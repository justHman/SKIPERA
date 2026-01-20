// Skipera Background Service Worker
// Handles API calls, storage, and communication between popup and content scripts

// Configuration
const CONFIG = {
  BASE_URL: 'https://www.coursera.org/api/',
  GRAPHQL_URL: 'https://www.coursera.org/graphql-gateway',
  GEMINI_API_URL: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
  HEADERS: {
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
    'x-coursera-application': 'ondemand',
    'x-coursera-version': '3bfd497de04ae0fef167b747fd85a6fbc8fb55df',
    'x-requested-with': 'XMLHttpRequest',
  }
};

// GraphQL Queries
const QUERIES = {
  GET_STATE_QUERY: `
    fragment CheckboxQuestion on Submission_CheckboxQuestion {
      gradeSettings { maxScore graderType __typename }
      partId: id
      questionSchema {
        options { ...Option __typename }
        prompt { ...SubmissionCmlContent ...SubmissionHtmlContent __typename }
        __typename
      }
      checkboxResponse: response { chosen __typename }
      __typename
    }
    fragment MultipleChoiceQuestion on Submission_MultipleChoiceQuestion {
      gradeSettings { maxScore graderType __typename }
      partId: id
      questionSchema {
        options { ...Option __typename }
        prompt { ...SubmissionCmlContent ...SubmissionHtmlContent __typename }
        __typename
      }
      multipleChoiceResponse: response { chosen __typename }
      __typename
    }
    fragment SubmissionPart on Submission_SubmissionPart {
      ...CheckboxQuestion
      ...MultipleChoiceQuestion
      __typename
    }
    fragment Submission on Submission_Submission {
      id
      parts { ...SubmissionPart __typename }
      lastSavedAt
      __typename
    }
    fragment InProgressAttempt on Submission_InProgressAttempt {
      id
      draft { ...Submission __typename }
      __typename
    }
    fragment Attempts on Submission_Attempts {
      attemptsAllowed
      attemptsMade
      attemptsRemaining
      inProgressAttempt { ...InProgressAttempt __typename }
      __typename
    }
    fragment AssignmentOutcome on Submission_AssignmentOutcome {
      earnedGrade
      isPassed
      __typename
    }
    fragment QueryStateSuccess on Submission_SubmissionState {
      allowedAction
      attempts { ...Attempts __typename }
      outcome { ...AssignmentOutcome __typename }
      __typename
    }
    query QueryState($courseId: ID!, $itemId: ID!) {
      SubmissionState {
        queryState(courseId: $courseId, itemId: $itemId) {
          ... on Submission_SubmissionState { ...QueryStateSuccess __typename }
          __typename
        }
        __typename
      }
    }
    fragment SubmissionCmlContent on CmlContent {
      cmlValue
      htmlWithMetadata { html __typename }
      __typename
    }
    fragment SubmissionHtmlContent on Submission_HtmlContent {
      value
      __typename
    }
    fragment Option on Submission_MultipleChoiceOption {
      display { ...SubmissionCmlContent ...SubmissionHtmlContent __typename }
      optionId: id
      __typename
    }
  `,
  
  INITIATE_ATTEMPT_QUERY: `
    mutation Submission_StartAttempt($courseId: ID!, $itemId: ID!) {
      Submission_StartAttempt(input: {courseId: $courseId, itemId: $itemId}) {
        ... on Submission_StartAttemptSuccess {
          submissionState { assignment { id __typename } __typename }
          __typename
        }
        ... on Submission_StartAttemptFailure {
          errors { errorCode __typename }
          __typename
        }
        __typename
      }
    }
  `,
  
  SAVE_RESPONSES_QUERY: `
    mutation Submission_SaveResponses($input: Submission_SaveResponsesInput!) {
      Submission_SaveResponses(input: $input) {
        ... on Submission_SaveResponsesSuccess {
          __typename
          submissionState {
            allowedAction
            warnings
            attempts {
              inProgressAttempt {
                draft { id lastSavedAt __typename }
                __typename
              }
              __typename
            }
            __typename
          }
        }
        ... on Submission_SaveResponsesFailure {
          __typename
          errors { errorCode __typename }
        }
        __typename
      }
    }
  `,
  
  SUBMIT_DRAFT_QUERY: `
    mutation Submission_SubmitLatestDraft($input: Submission_SubmitLatestDraftInput!) {
      Submission_SubmitLatestDraft(input: $input) {
        ... on Submission_SubmitLatestDraftSuccess {
          __typename
          submissionState { allowedAction warnings __typename }
        }
        ... on Submission_SubmitLatestDraftFailure {
          __typename
          errors { errorCode __typename }
        }
        __typename
      }
    }
  `
};

// Utility Functions
async function getCookies(domain) {
  try {
    const cookies = await chrome.cookies.getAll({ domain });
    return cookies.reduce((acc, cookie) => {
      acc[cookie.name] = cookie.value;
      return acc;
    }, {});
  } catch (error) {
    console.error('Error getting cookies:', error);
    return {};
  }
}

async function makeRequest(url, options = {}) {
  console.log('Making request to:', url);
  const cookies = await getCookies('coursera.org');
  const csrfToken = cookies['CSRF3-Token'];
  
  const headers = {
    ...CONFIG.HEADERS,
    'Content-Type': 'application/json',
    ...(csrfToken && { 'x-csrf3-token': csrfToken }),
    ...options.headers
  };

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include'
    });

    const data = await response.json();
    console.log('Response from', url, ':', data);
    return data;
  } catch (error) {
    console.error('Request error:', error);
    throw error;
  }
}

// Message Handler
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received message:', message);
  handleMessage(message, sender).then(result => {
    console.log('Background sending response:', result);
    sendResponse(result);
  }).catch(err => {
    console.error('Background error:', err);
    sendResponse({ success: false, error: err.message });
  });
  return true; // Keep the message channel open for async response
});

async function handleMessage(message, sender) {
  switch (message.action) {
    case 'getUserId':
      return await getUserId();
    
    case 'getCourseData':
      return await getCourseData(message.slug);
    
    case 'getVideoMetadata':
      return await getVideoMetadata(message.courseId, message.itemId);
    
    case 'watchVideo':
      return await watchVideo(message.userId, message.courseId, message.slug, message.item, message.metadata);
    
    case 'readItem':
      return await readItem(message.courseId, message.itemId, message.userId);
    
    case 'getAssessmentState':
      return await getAssessmentState(message.courseId, message.itemId);
    
    case 'initiateAttempt':
      return await initiateAttempt(message.courseId, message.itemId);
    
    case 'solveAssessment':
      return await solveAssessment(message.courseId, message.itemId);
    
    case 'getGeminiAnswer':
      return await getGeminiAnswer(message.questions);
    
    default:
      return { success: false, error: 'Unknown action' };
  }
}

// API Functions
async function getUserId() {
  try {
    const data = await makeRequest(CONFIG.BASE_URL + 'adminUserPermissions.v1?q=my');
    
    if (data.elements && data.elements.length > 0) {
      return { success: true, userId: data.elements[0].id };
    }
    return { success: false, error: 'Could not get user ID' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getCourseData(slug) {
  try {
    const params = new URLSearchParams({
      q: 'slug',
      slug: slug,
      includes: 'modules,lessons,passableItemGroups,passableItemGroupChoices,passableLessonElements,items,tracks,gradePolicy,gradingParameters,embeddedContentMapping',
      fields: 'moduleIds,onDemandCourseMaterialModules.v1(name,slug,description,timeCommitment,lessonIds,optional,learningObjectives),onDemandCourseMaterialLessons.v1(name,slug,timeCommitment,elementIds,optional,trackId),onDemandCourseMaterialPassableItemGroups.v1(requiredPassedCount,passableItemGroupChoiceIds,trackId),onDemandCourseMaterialPassableItemGroupChoices.v1(name,description,itemIds),onDemandCourseMaterialPassableLessonElements.v1(gradingWeight,isRequiredForPassing),onDemandCourseMaterialItems.v2(name,originalName,slug,timeCommitment,contentSummary,isLocked,lockableByItem,itemLockedReasonCode,trackId,lockedStatus,itemLockSummary,customDisplayTypenameOverride),onDemandCourseMaterialTracks.v1(passablesCount),onDemandGradingParameters.v1(gradedAssignmentGroups),contentAtomRelations.v1(embeddedContentSourceCourseId,subContainerId)',
      showLockedItems: true
    });

    const data = await makeRequest(`${CONFIG.BASE_URL}onDemandCourseMaterials.v2/?${params}`);
    
    if (data.elements && data.elements.length > 0) {
      return {
        success: true,
        courseId: data.elements[0].id,
        modules: data.linked?.['onDemandCourseMaterialModules.v1'] || [],
        items: data.linked?.['onDemandCourseMaterialItems.v2'] || []
      };
    }
    return { success: false, error: 'Course not found' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getVideoMetadata(courseId, itemId) {
  try {
    const params = new URLSearchParams({
      includes: 'video',
      fields: 'disableSkippingForward,startMs,endMs'
    });

    const data = await makeRequest(`${CONFIG.BASE_URL}onDemandLectureVideos.v1/${courseId}~${itemId}?${params}`);
    
    if (data.elements && data.elements.length > 0) {
      return {
        success: true,
        canSkip: !data.elements[0].disableSkippingForward,
        trackingId: data.linked?.['onDemandVideos.v1']?.[0]?.id
      };
    }
    return { success: false, error: 'Video metadata not found' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function watchVideo(userId, courseId, slug, item, metadata) {
  try {
    const cookies = await getCookies('coursera.org');
    const csrfToken = cookies['CSRF3-Token'];
    
    const headers = {
      ...CONFIG.HEADERS,
      'Content-Type': 'application/json',
      'x-csrf3-token': csrfToken
    };

    // If can skip, just end the video
    if (metadata.canSkip) {
      await fetch(
        `${CONFIG.BASE_URL}opencourse.v1/user/${userId}/course/${slug}/item/${item.id}/lecture/videoEvents/ended?autoEnroll=false`,
        {
          method: 'POST',
          headers,
          body: '{"contentRequestBody":{}}',
          credentials: 'include'
        }
      );
      return { success: true, skipped: true };
    }

    // Start video
    await fetch(
      `${CONFIG.BASE_URL}opencourse.v1/user/${userId}/course/${slug}/item/${item.id}/lecture/videoEvents/play?autoEnroll=false`,
      {
        method: 'POST',
        headers,
        body: '{"contentRequestBody":{}}',
        credentials: 'include'
      }
    );

    // Update progress
    await fetch(
      `${CONFIG.BASE_URL}onDemandVideoProgresses.v1/${userId}~${courseId}~${metadata.trackingId}`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          videoProgressId: `${userId}~${courseId}~${metadata.trackingId}`,
          viewedUpTo: item.timeCommitment + 2000
        }),
        credentials: 'include'
      }
    );

    // End video
    await fetch(
      `${CONFIG.BASE_URL}opencourse.v1/user/${userId}/course/${slug}/item/${item.id}/lecture/videoEvents/ended?autoEnroll=false`,
      {
        method: 'POST',
        headers,
        body: '{"contentRequestBody":{}}',
        credentials: 'include'
      }
    );

    return { success: true, skipped: false };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function readItem(courseId, itemId, userId) {
  try {
    const data = await makeRequest(`${CONFIG.BASE_URL}onDemandSupplementCompletions.v1`, {
      method: 'POST',
      body: JSON.stringify({
        courseId,
        itemId,
        userId: parseInt(userId)
      })
    });
    
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getAssessmentState(courseId, itemId) {
  try {
    const data = await makeRequest(`${CONFIG.GRAPHQL_URL}?opname=QueryState`, {
      method: 'POST',
      body: JSON.stringify({
        operationName: 'QueryState',
        variables: { courseId, itemId },
        query: QUERIES.GET_STATE_QUERY
      })
    });
    
    if (data.data?.SubmissionState?.queryState) {
      return { success: true, state: data.data.SubmissionState.queryState };
    }
    return { success: false, error: 'Could not get assessment state' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function initiateAttempt(courseId, itemId) {
  try {
    const data = await makeRequest(`${CONFIG.GRAPHQL_URL}?opname=Submission_StartAttempt`, {
      method: 'POST',
      body: JSON.stringify({
        operationName: 'Submission_StartAttempt',
        variables: { courseId, itemId },
        query: QUERIES.INITIATE_ATTEMPT_QUERY
      })
    });
    
    const responseText = JSON.stringify(data);
    if (responseText.includes('Submission_StartAttemptSuccess')) {
      return { success: true };
    }
    return { success: false, error: 'Could not start attempt' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function saveResponses(courseId, itemId, attemptId, responses) {
  try {
    const data = await makeRequest(`${CONFIG.GRAPHQL_URL}?opname=Submission_SaveResponses`, {
      method: 'POST',
      body: JSON.stringify({
        operationName: 'Submission_SaveResponses',
        variables: {
          input: {
            courseId,
            itemId,
            attemptId,
            questionResponses: responses
          }
        },
        query: QUERIES.SAVE_RESPONSES_QUERY
      })
    });
    
    const responseText = JSON.stringify(data);
    return { success: responseText.includes('Submission_SaveResponsesSuccess') };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function submitDraft(courseId, itemId, submissionId) {
  try {
    const data = await makeRequest(`${CONFIG.GRAPHQL_URL}?opname=Submission_SubmitLatestDraft`, {
      method: 'POST',
      body: JSON.stringify({
        operationName: 'Submission_SubmitLatestDraft',
        variables: {
          input: { courseId, itemId, submissionId }
        },
        query: QUERIES.SUBMIT_DRAFT_QUERY
      })
    });
    
    const responseText = JSON.stringify(data);
    return { success: responseText.includes('Submission_SubmitLatestDraftSuccess') };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getGeminiAnswer(questions) {
  try {
    const settings = await chrome.storage.local.get(['geminiApiKey']);
    const apiKey = settings.geminiApiKey;
    
    if (!apiKey) {
      return { success: false, error: 'Gemini API key not configured' };
    }

    const prompt = `Answer the provided questions. Be precise and concise. 
    The questions are in a dict format with the key representing the question id and the value a JSON dict containing several things.
    Questions may have single-choice or multiple-choice answers, which would be specified by the user in the JSON data.
    The question/option values might have HTML data but ignore that.
    
    Return your answer in this exact JSON format:
    {
      "responses": [
        {
          "question_id": "question_id_here",
          "option_id": ["option_id_here"],
          "type": "Single" or "Multi"
        }
      ]
    }
    
    Questions: ${JSON.stringify(questions)}`;

    const response = await fetch(`${CONFIG.GEMINI_API_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          temperature: 0.1,
          topK: 1,
          topP: 1,
          maxOutputTokens: 2048
        }
      })
    });

    const data = await response.json();
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (content) {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return { success: true, answers: JSON.parse(jsonMatch[0]) };
      }
    }
    
    return { success: false, error: 'Could not parse Gemini response' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function solveAssessment(courseId, itemId) {
  try {
    // Get assessment state
    let stateResult = await getAssessmentState(courseId, itemId);
    if (!stateResult.success) {
      return stateResult;
    }

    const state = stateResult.state;
    
    // Check if already passed
    if (state.outcome?.isPassed) {
      return { success: true, message: 'Already passed this assessment' };
    }

    // Check attempts remaining
    if (state.attempts?.attemptsRemaining === 0) {
      return { success: false, error: 'No attempts remaining' };
    }

    // Start new attempt if needed
    if (state.allowedAction === 'START_NEW_ATTEMPT') {
      const attemptResult = await initiateAttempt(courseId, itemId);
      if (!attemptResult.success) {
        return attemptResult;
      }
      
      // Re-fetch state after starting attempt
      stateResult = await getAssessmentState(courseId, itemId);
      if (!stateResult.success) {
        return stateResult;
      }
    }

    // Get questions from draft
    const draft = stateResult.state.attempts?.inProgressAttempt;
    if (!draft) {
      return { success: false, error: 'No draft in progress' };
    }

    const draftId = draft.id;
    const attemptId = draft.draft?.id;
    const questions = draft.draft?.parts || [];

    // Format questions for Gemini
    const formattedQuestions = {};
    const whitelistedTypes = ['Submission_CheckboxQuestion', 'Submission_MultipleChoiceQuestion'];
    
    for (const question of questions) {
      if (!whitelistedTypes.includes(question.__typename)) {
        continue;
      }

      const options = question.questionSchema?.options?.map(opt => ({
        id: opt.optionId,
        text: opt.display?.cmlValue || opt.display?.value || opt.display?.htmlWithMetadata?.html || ''
      })) || [];

      formattedQuestions[question.partId] = {
        Question: question.questionSchema?.prompt?.cmlValue || 
                  question.questionSchema?.prompt?.value ||
                  question.questionSchema?.prompt?.htmlWithMetadata?.html || '',
        Options: options,
        Type: question.__typename === 'Submission_MultipleChoiceQuestion' ? 'Single-Choice' : 'Multi-Choice'
      };
    }

    // Get AI answers
    const geminiResult = await getGeminiAnswer(formattedQuestions);
    if (!geminiResult.success) {
      return geminiResult;
    }

    // Format responses for submission
    const answerResponses = geminiResult.answers.responses.map(answer => ({
      questionId: answer.question_id,
      questionType: answer.type === 'Single' ? 'MULTIPLE_CHOICE' : 'CHECKBOX',
      questionResponse: {
        [answer.type === 'Single' ? 'multipleChoiceResponse' : 'checkboxResponse']: {
          chosen: answer.type === 'Single' ? answer.option_id[0] : answer.option_id
        }
      }
    }));

    // Save responses
    const saveResult = await saveResponses(courseId, itemId, draftId, answerResponses);
    if (!saveResult.success) {
      return saveResult;
    }

    // Submit draft
    const submitResult = await submitDraft(courseId, itemId, attemptId);
    if (!submitResult.success) {
      return submitResult;
    }

    // Get final grade
    const finalState = await getAssessmentState(courseId, itemId);
    if (finalState.success && finalState.state.outcome) {
      return {
        success: true,
        grade: finalState.state.outcome.earnedGrade,
        passed: finalState.state.outcome.isPassed
      };
    }

    return { success: true, message: 'Assessment submitted' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Listen for installation
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    // Set default settings
    chrome.storage.local.set({
      useLLM: false,
      geminiApiKey: ''
    });
    
    // Open options page
    chrome.runtime.openOptionsPage();
  }
});

console.log('Skipera Background Service Worker loaded');
