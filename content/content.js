// Skipera Content Script
// Runs on Coursera pages to interact with the DOM and coordinate with background

// Prevent multiple injections
if (window.skiperaInitialized) {
  console.log('Skipera already initialized');
} else {
  window.skiperaInitialized = true;

// ==================== PROGRESS MANAGER ====================
// Manage multiple courses running in parallel with separate progress bars
class ProgressManager {
  constructor() {
    this.tasks = new Map(); // taskId -> task info
    this.container = null;
    this.init();
  }

  init() {
    this.container = document.createElement('div');
    this.container.id = 'skipera-progress-container';
    this.container.innerHTML = `
      <div class="skipera-progress-header">
        <span class="skipera-progress-title">⚡ Skipera Tasks</span>
        <button class="skipera-progress-minimize" id="skipera-minimize">−</button>
      </div>
      <div class="skipera-progress-list" id="skipera-progress-list"></div>
    `;
    document.body.appendChild(this.container);

    document.getElementById('skipera-minimize').addEventListener('click', () => {
      this.container.classList.toggle('minimized');
      document.getElementById('skipera-minimize').textContent = 
        this.container.classList.contains('minimized') ? '+' : '−';
    });
  }

  createTask(courseSlug, courseName, taskType = 'auto') {
    const taskId = `${courseSlug}-${Date.now()}`;
    
    const existingTask = this.getRunningTask(courseSlug);
    if (existingTask) {
      return { success: false, error: 'This course is already running', taskId: existingTask.taskId };
    }

    const task = {
      taskId,
      courseSlug,
      courseName: courseName || courseSlug,
      taskType,
      status: 'running',
      current: 0,
      total: 0,
      logs: [],
      startTime: Date.now(),
      abortController: new AbortController()
    };

    this.tasks.set(taskId, task);
    console.log('[Skipera] Task created:', taskId, task);
    this.renderTask(task);
    this.showContainer();
    console.log('[Skipera] Container element:', this.container);

    return { success: true, taskId };
  }

  getRunningTask(courseSlug) {
    for (const [taskId, task] of this.tasks) {
      if (task.courseSlug === courseSlug && task.status === 'running') {
        return task;
      }
    }
    return null;
  }

  updateProgress(taskId, current, total) {
    const task = this.tasks.get(taskId);
    if (!task) return;
    task.current = current;
    task.total = total;
    this.updateTaskUI(task);
  }

  addLog(taskId, message, level = 'info') {
    const task = this.tasks.get(taskId);
    if (!task) return;
    task.logs.push({ message, level, time: new Date().toLocaleTimeString() });
    if (task.logs.length > 50) task.logs.shift();
    this.updateTaskUI(task);
  }

  setStatus(taskId, status) {
    const task = this.tasks.get(taskId);
    if (!task) return;
    task.status = status;
    if (status === 'completed' || status === 'error' || status === 'stopped') {
      task.endTime = Date.now();
    }
    this.updateTaskUI(task);
  }

  stopTask(taskId) {
    const task = this.tasks.get(taskId);
    if (!task) return;
    task.abortController.abort();
    this.setStatus(taskId, 'stopped');
    this.addLog(taskId, 'Task stopped', 'warning');
  }

  removeTask(taskId) {
    const task = this.tasks.get(taskId);
    if (task && task.status === 'running') task.abortController.abort();
    this.tasks.delete(taskId);
    const el = document.getElementById(`skipera-task-${taskId}`);
    if (el) el.remove();
    if (this.tasks.size === 0) this.hideContainer();
  }

  renderTask(task) {
    const list = document.getElementById('skipera-progress-list');
    const taskEl = document.createElement('div');
    taskEl.id = `skipera-task-${task.taskId}`;
    taskEl.className = 'skipera-task-item';
    taskEl.innerHTML = this.getTaskHTML(task);
    list.appendChild(taskEl);
    this.bindTaskEvents(task.taskId);
  }

  updateTaskUI(task) {
    const taskEl = document.getElementById(`skipera-task-${task.taskId}`);
    if (!taskEl) return;
    taskEl.innerHTML = this.getTaskHTML(task);
    this.bindTaskEvents(task.taskId);
  }

  getTaskHTML(task) {
    const percent = task.total > 0 ? Math.round((task.current / task.total) * 100) : 0;
    const statusIcon = this.getStatusIcon(task.status);
    const statusClass = `status-${task.status}`;
    const taskTypeLabel = this.getTaskTypeLabel(task.taskType);
    const duration = this.formatDuration(task.startTime, task.endTime);
    
    const lastLogs = task.logs.slice(-3).reverse();
    const logsHTML = lastLogs.map(log => 
      `<div class="skipera-log-item log-${log.level}">[${log.time}] ${log.message}</div>`
    ).join('');

    return `
      <div class="skipera-task-header ${statusClass}">
        <div class="skipera-task-info">
          <span class="skipera-task-icon">${statusIcon}</span>
          <div class="skipera-task-details">
            <span class="skipera-task-name">${task.courseName}</span>
            <span class="skipera-task-type">${taskTypeLabel}</span>
          </div>
        </div>
        <div class="skipera-task-actions">
          ${task.status === 'running' ? 
            `<button class="skipera-task-btn stop" data-action="stop" title="Stop">⏹</button>` : 
            `<button class="skipera-task-btn remove" data-action="remove" title="Remove">✕</button>`
          }
        </div>
      </div>
      <div class="skipera-task-progress">
        <div class="skipera-progress-bar-inner">
          <div class="skipera-progress-fill ${statusClass}" style="width: ${percent}%"></div>
        </div>
        <div class="skipera-progress-stats">
          <span>${task.current}/${task.total}</span>
          <span>${percent}%</span>
          <span>${duration}</span>
        </div>
      </div>
      <div class="skipera-task-logs">${logsHTML || '<div class="skipera-log-item log-info">Starting...</div>'}</div>
    `;
  }

  bindTaskEvents(taskId) {
    const taskEl = document.getElementById(`skipera-task-${taskId}`);
    if (!taskEl) return;
    taskEl.querySelectorAll('.skipera-task-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = btn.dataset.action;
        if (action === 'stop') this.stopTask(taskId);
        else if (action === 'remove') this.removeTask(taskId);
      });
    });
  }

  getStatusIcon(status) {
    switch (status) {
      case 'running': return '🔄';
      case 'completed': return '✅';
      case 'error': return '❌';
      case 'stopped': return '⏹';
      default: return '⏳';
    }
  }

  getTaskTypeLabel(taskType) {
    switch (taskType) {
      case 'auto': return 'Auto Complete';
      case 'videos': return 'Watch Videos';
      case 'materials': return 'Read Materials';
      case 'quiz': return 'Solve Quiz';
      default: return taskType;
    }
  }

  formatDuration(startTime, endTime) {
    const end = endTime || Date.now();
    const diff = Math.floor((end - startTime) / 1000);
    const mins = Math.floor(diff / 60);
    const secs = diff % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  showContainer() { 
    console.log('[Skipera] Showing progress container');
    this.container.classList.add('visible'); 
    console.log('[Skipera] Container classes:', this.container.className);
  }
  hideContainer() { 
    console.log('[Skipera] Hiding progress container');
    this.container.classList.remove('visible'); 
  }
  isTaskAborted(taskId) {
    const task = this.tasks.get(taskId);
    return task?.abortController?.signal?.aborted || false;
  }
}

// Global Progress Manager
const progressManager = new ProgressManager();

// ==================== MAIN SKIPERA CLASS ====================
class SkiperaContent {
  constructor() {
    this.userId = null;
    this.courseId = null;
    this.courseSlug = null;
    this.courseName = null;
    this.items = [];
    this.isReady = false;
    this.init();
  }

  async init() {
    console.log('Skipera Content Script starting...');
    this.setupMessageListener();
    await this.extractCourseInfo();
    this.injectUI();
    this.isReady = true;
    console.log('Skipera Content Script initialized', {
      userId: this.userId,
      courseId: this.courseId,
      courseSlug: this.courseSlug
    });
  }

  async extractCourseInfo() {
    const urlMatch = window.location.href.match(/\/learn\/([^\/\?]+)/);
    if (urlMatch) this.courseSlug = urlMatch[1];

    const courseNameEl = document.querySelector('h1[data-e2e="course-title"]') ||
                         document.querySelector('.course-name') ||
                         document.querySelector('h1');
    if (courseNameEl) this.courseName = courseNameEl.textContent.trim();

    try {
      const response = await chrome.runtime.sendMessage({ action: 'getUserId' });
      if (response && response.success) this.userId = response.userId;
    } catch (error) {
      console.error('Failed to get user ID:', error);
    }

    if (this.courseSlug) {
      try {
        const response = await chrome.runtime.sendMessage({ 
          action: 'getCourseData', 
          slug: this.courseSlug 
        });
        if (response && response.success) {
          this.courseId = response.courseId;
          this.items = response.items || [];
        }
      } catch (error) {
        console.error('Failed to get course data:', error);
      }
    }
  }

  injectUI() {
    const fab = document.createElement('div');
    fab.id = 'skipera-fab';
    fab.innerHTML = `
      <div class="skipera-fab-btn" id="skipera-fab-btn">
        <span class="skipera-icon">⚡</span>
      </div>
      <div class="skipera-fab-menu" id="skipera-fab-menu">
        <button class="skipera-menu-item" data-action="auto-complete">
          <span>🚀</span> Auto Complete
        </button>
        <button class="skipera-menu-item" data-action="watch-videos">
          <span>📺</span> Watch All Videos
        </button>
        <button class="skipera-menu-item" data-action="watch-video">
          <span>▶️</span> Watch This Video
        </button>
        <button class="skipera-menu-item" data-action="read-item">
          <span>📚</span> Read This Material
        </button>
        <button class="skipera-menu-item disabled" data-action="solve-quiz" disabled>
          <span>🤖</span> Solve Quiz with AI <small>(Coming Soon)</small>
        </button>
      </div>
    `;
    document.body.appendChild(fab);

    // Bind events
    const fabBtn = document.getElementById('skipera-fab-btn');
    const fabMenu = document.getElementById('skipera-fab-menu');
    
    fabBtn.addEventListener('click', () => {
      fabMenu.classList.toggle('active');
    });

    // Close menu when clicking outside
    document.addEventListener('click', (e) => {
      if (!fab.contains(e.target)) {
        fabMenu.classList.remove('active');
      }
    });

    // Bind menu items
    fabMenu.querySelectorAll('.skipera-menu-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const action = e.currentTarget.dataset.action;
        this.handleAction(action);
        fabMenu.classList.remove('active');
      });
    });
  }

  setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      console.log('Content script received message:', message);
      this.handleMessage(message).then(result => {
        console.log('Content script sending response:', result);
        sendResponse(result);
      }).catch(err => {
        console.error('Content script error:', err);
        sendResponse({ success: false, error: err.message });
      });
      return true;
    });
  }

  async handleMessage(message) {
    switch (message.action) {
      case 'getCourseInfo':
        // Return success if we have at least the course slug
        return {
          success: !!this.courseSlug,
          data: {
            courseSlug: this.courseSlug,
            courseId: this.courseId || 'Loading...',
            courseName: this.courseName || this.courseSlug || 'Unknown',
            userId: this.userId || 'Loading...'
          }
        };
      
      case 'autoComplete':
        return await this.autoComplete(message.useLLM);
      
      case 'watchVideos':
        return await this.watchAllVideos();
      
      case 'readMaterials':
        return await this.readAllMaterials();
      
      case 'solveQuiz':
        return await this.solveCurrentQuiz();
      
      default:
        return { success: false, error: 'Unknown action' };
    }
  }

  async refreshCourseData() {
    // Re-fetch course data if not available
    if (!this.items || this.items.length === 0) {
      if (this.courseSlug) {
        console.log('Refreshing course data for slug:', this.courseSlug);
        try {
          // Try calling API directly from content script (has cookies)
          const data = await this.fetchCourseDataDirect(this.courseSlug);
          if (data) {
            this.courseId = data.courseId;
            this.items = data.items || [];
            console.log('Got items directly:', this.items.length);
          } else {
            // Fallback to background
            const response = await chrome.runtime.sendMessage({ 
              action: 'getCourseData', 
              slug: this.courseSlug 
            });
            if (response && response.success) {
              this.courseId = response.courseId;
              this.items = response.items || [];
              console.log('Got items from background:', this.items.length);
            }
          }
        } catch (error) {
          console.error('Failed to refresh course data:', error);
        }
      }
    }

    // Also refresh userId if not available
    if (!this.userId) {
      try {
        const userIdData = await this.fetchUserIdDirect();
        if (userIdData) {
          this.userId = userIdData;
        } else {
          const response = await chrome.runtime.sendMessage({ action: 'getUserId' });
          if (response && response.success) {
            this.userId = response.userId;
          }
        }
      } catch (error) {
        console.error('Failed to get user ID:', error);
      }
    }
  }

  async fetchUserIdDirect() {
    try {
      const response = await fetch('https://www.coursera.org/api/adminUserPermissions.v1?q=my', {
        credentials: 'include',
        headers: {
          'x-coursera-application': 'ondemand',
          'x-requested-with': 'XMLHttpRequest'
        }
      });
      const data = await response.json();
      if (data.elements && data.elements.length > 0) {
        return data.elements[0].id;
      }
    } catch (error) {
      console.error('Direct fetch user ID error:', error);
    }
    return null;
  }

  async fetchCourseDataDirect(slug) {
    try {
      const params = new URLSearchParams({
        q: 'slug',
        slug: slug,
        includes: 'modules,lessons,passableItemGroups,passableItemGroupChoices,passableLessonElements,items,tracks,gradePolicy,gradingParameters,embeddedContentMapping',
        fields: 'moduleIds,onDemandCourseMaterialModules.v1(name,slug,description,timeCommitment,lessonIds,optional,learningObjectives),onDemandCourseMaterialLessons.v1(name,slug,timeCommitment,elementIds,optional,trackId),onDemandCourseMaterialPassableItemGroups.v1(requiredPassedCount,passableItemGroupChoiceIds,trackId),onDemandCourseMaterialPassableItemGroupChoices.v1(name,description,itemIds),onDemandCourseMaterialPassableLessonElements.v1(gradingWeight,isRequiredForPassing),onDemandCourseMaterialItems.v2(name,originalName,slug,timeCommitment,contentSummary,isLocked,lockableByItem,itemLockedReasonCode,trackId,lockedStatus,itemLockSummary,customDisplayTypenameOverride),onDemandCourseMaterialTracks.v1(passablesCount),onDemandGradingParameters.v1(gradedAssignmentGroups),contentAtomRelations.v1(embeddedContentSourceCourseId,subContainerId)',
        showLockedItems: 'true'
      });

      const response = await fetch(`https://www.coursera.org/api/onDemandCourseMaterials.v2/?${params}`, {
        credentials: 'include',
        headers: {
          'x-coursera-application': 'ondemand',
          'x-requested-with': 'XMLHttpRequest'
        }
      });
      
      const data = await response.json();
      console.log('Direct course data response:', data);
      
      if (data.elements && data.elements.length > 0) {
        return {
          courseId: data.elements[0].id,
          items: data.linked?.['onDemandCourseMaterialItems.v2'] || []
        };
      }
    } catch (error) {
      console.error('Direct fetch course data error:', error);
    }
    return null;
  }

  async handleAction(action) {
    switch (action) {
      case 'auto-complete':
        await this.autoComplete(false);
        break;
      
      case 'watch-videos':
        await this.watchAllVideos();
        break;
      
      case 'watch-video':
        this.showNotification('Watching video...', 'info');
        await this.watchCurrentVideo();
        break;
      
      case 'read-item':
        this.showNotification('Marking as read...', 'info');
        await this.readCurrentItem();
        break;
      
      case 'solve-quiz':
        this.showNotification('This feature is coming soon!', 'info');
        break;
    }
  }

  async autoComplete(useLLM = false, taskId = null) {
    // Refresh data first
    await this.refreshCourseData();

    // Create task if not provided
    if (!taskId) {
      const result = progressManager.createTask(this.courseSlug, this.courseName || this.courseSlug, 'auto');
      if (!result.success) {
        this.showNotification(result.error || 'Cannot create task', 'error');
        return { success: false, error: result.error };
      }
      taskId = result.taskId;
    }

    if (!this.items || this.items.length === 0) {
      progressManager.addLog(taskId, 'No items found in course', 'error');
      progressManager.setStatus(taskId, 'error');
      this.showNotification('Cannot get course data. Please check if you are logged in to Coursera.', 'error');
      return { success: false, error: 'No items found' };
    }

    const total = this.items.length;
    let current = 0;

    progressManager.addLog(taskId, `Found ${total} items`, 'info');
    progressManager.updateProgress(taskId, current, total);

    for (const item of this.items) {
      // Check if task was stopped
      if (progressManager.isTaskAborted(taskId)) {
        progressManager.addLog(taskId, 'Task was stopped', 'warning');
        return { success: false, error: 'Task aborted' };
      }

      current++;
      progressManager.updateProgress(taskId, current, total);
      
      const typeName = item.contentSummary?.typeName;
      
      try {
        if (typeName === 'lecture') {
          progressManager.addLog(taskId, `Watching: ${item.name}`, 'info');
          await this.watchVideo(item);
        } else if (typeName === 'supplement') {
          progressManager.addLog(taskId, `Reading: ${item.name}`, 'info');
          await this.readItem(item.id);
        } else if (typeName === 'staffGraded' && useLLM) {
          progressManager.addLog(taskId, `Solving quiz: ${item.name}`, 'info');
          await this.solveAssessment(item.id);
        } else if (typeName === 'ungradedAssignment') {
          progressManager.addLog(taskId, `Skipping: ${item.name}`, 'info');
        }
        
        await this.delay(500);
      } catch (error) {
        progressManager.addLog(taskId, `Error with ${item.name}: ${error.message}`, 'error');
      }
    }

    progressManager.setStatus(taskId, 'completed');
    progressManager.addLog(taskId, 'Completed!', 'success');
    this.showNotification('Auto-complete finished!', 'success');
    return { success: true };
  }

  async watchAllVideos(taskId = null) {
    // Refresh data first
    await this.refreshCourseData();

    // Create task if not provided
    if (!taskId) {
      const result = progressManager.createTask(this.courseSlug, this.courseName || this.courseSlug, 'videos');
      if (!result.success) {
        this.showNotification(result.error || 'Cannot create task', 'error');
        return { success: false, error: result.error };
      }
      taskId = result.taskId;
    }

    const videos = this.items.filter(item => item.contentSummary?.typeName === 'lecture');
    
    if (videos.length === 0) {
      progressManager.addLog(taskId, 'No videos found', 'error');
      progressManager.setStatus(taskId, 'error');
      this.showNotification('No videos found. Please check if you are logged in to Coursera.', 'error');
      return { success: false, error: 'No videos found' };
    }

    const total = videos.length;
    let current = 0;

    progressManager.addLog(taskId, `Found ${total} videos`, 'info');
    progressManager.updateProgress(taskId, current, total);

    for (const video of videos) {
      if (progressManager.isTaskAborted(taskId)) {
        progressManager.addLog(taskId, 'Task was stopped', 'warning');
        return { success: false, error: 'Task aborted' };
      }

      current++;
      progressManager.updateProgress(taskId, current, total);
      progressManager.addLog(taskId, `Watching: ${video.name}`, 'info');
      
      await this.watchVideo(video);
      await this.delay(500);
    }

    progressManager.setStatus(taskId, 'completed');
    progressManager.addLog(taskId, 'Completed!', 'success');
    this.showNotification('All videos watched!', 'success');
    return { success: true };
  }

  async readAllMaterials(taskId = null) {
    // Refresh data first
    await this.refreshCourseData();

    // Create task if not provided
    if (!taskId) {
      const result = progressManager.createTask(this.courseSlug, this.courseName || this.courseSlug, 'materials');
      if (!result.success) {
        this.showNotification(result.error || 'Cannot create task', 'error');
        return { success: false, error: result.error };
      }
      taskId = result.taskId;
    }

    const materials = this.items.filter(item => item.contentSummary?.typeName === 'supplement');
    
    if (materials.length === 0) {
      progressManager.addLog(taskId, 'No materials found', 'error');
      progressManager.setStatus(taskId, 'error');
      this.showNotification('No materials found. Please check if you are logged in to Coursera.', 'error');
      return { success: false, error: 'No materials found' };
    }

    const total = materials.length;
    let current = 0;

    progressManager.addLog(taskId, `Found ${total} materials`, 'info');
    progressManager.updateProgress(taskId, current, total);

    for (const material of materials) {
      if (progressManager.isTaskAborted(taskId)) {
        progressManager.addLog(taskId, 'Task was stopped', 'warning');
        return { success: false, error: 'Task aborted' };
      }

      current++;
      progressManager.updateProgress(taskId, current, total);
      progressManager.addLog(taskId, `Reading: ${material.name}`, 'info');
      
      await this.readItem(material.id);
      await this.delay(300);
    }

    progressManager.setStatus(taskId, 'completed');
    progressManager.addLog(taskId, 'Completed!', 'success');
    this.showNotification('All materials read!', 'success');
    return { success: true };
  }

  async watchCurrentVideo() {
    await this.refreshCourseData();
    const itemId = this.extractCurrentItemId();
    if (!itemId) {
      this.showNotification('Cannot identify current video', 'error');
      return;
    }

    const item = this.items.find(i => i.id === itemId);
    if (!item || item.contentSummary?.typeName !== 'lecture') {
      this.showNotification('This is not a video page', 'error');
      return;
    }

    await this.watchVideo(item);
    this.showNotification('Video watched!', 'success');
  }

  async readCurrentItem() {
    const itemId = this.extractCurrentItemId();
    if (!itemId) {
      this.showNotification('Cannot identify current material', 'error');
      return;
    }

    await this.readItem(itemId);
    this.showNotification('Marked as read!', 'success');
  }

  async solveCurrentQuiz() {
    const itemId = this.extractCurrentItemId();
    if (!itemId) {
      this.showNotification('Cannot identify current quiz', 'error');
      return;
    }

    try {
      const result = await this.solveAssessment(itemId);
      if (result.success) {
        if (result.passed) {
          this.showNotification(`Passed! Score: ${result.grade}`, 'success');
        } else {
          this.showNotification(`Submitted. Score: ${result.grade || 'Grading...'}`, 'info');
        }
      } else {
        this.showNotification(`Error: ${result.error || result.message}`, 'error');
      }
    } catch (error) {
      this.showNotification(`Error: ${error.message}`, 'error');
    }
  }

  async watchVideo(item) {
    // Get video metadata
    const metadataResponse = await chrome.runtime.sendMessage({
      action: 'getVideoMetadata',
      courseId: this.courseId,
      itemId: item.id
    });

    // If getVideoMetadata is not implemented in background, use a fallback
    const metadata = metadataResponse?.success ? metadataResponse : { canSkip: true, trackingId: item.id };

    return await chrome.runtime.sendMessage({
      action: 'watchVideo',
      userId: this.userId,
      courseId: this.courseId,
      slug: this.courseSlug,
      item: item,
      metadata: metadata
    });
  }

  async readItem(itemId) {
    return await chrome.runtime.sendMessage({
      action: 'readItem',
      courseId: this.courseId,
      itemId: itemId,
      userId: this.userId
    });
  }

  async solveAssessment(itemId) {
    return await chrome.runtime.sendMessage({
      action: 'solveAssessment',
      courseId: this.courseId,
      itemId: itemId
    });
  }

  extractCurrentItemId() {
    // Try to extract item ID from URL
    const urlMatch = window.location.href.match(/\/item\/([^\/\?]+)/);
    if (urlMatch) {
      return urlMatch[1];
    }

    // Try to extract from quiz/assessment URL
    const quizMatch = window.location.href.match(/\/quiz\/([^\/\?]+)/) ||
                      window.location.href.match(/\/exam\/([^\/\?]+)/);
    if (quizMatch) {
      return quizMatch[1];
    }

    return null;
  }

  sendProgress(data) {
    chrome.runtime.sendMessage(data);
  }

  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `skipera-notification skipera-notification-${type}`;
    notification.innerHTML = `
      <span class="skipera-notification-icon">${this.getNotificationIcon(type)}</span>
      <span class="skipera-notification-text">${message}</span>
    `;
    document.body.appendChild(notification);

    // Animate in
    requestAnimationFrame(() => {
      notification.classList.add('show');
    });

    // Remove after 3 seconds
    setTimeout(() => {
      notification.classList.remove('show');
      setTimeout(() => notification.remove(), 300);
    }, 3000);
  }

  getNotificationIcon(type) {
    switch (type) {
      case 'success': return '✅';
      case 'error': return '❌';
      case 'warning': return '⚠️';
      default: return 'ℹ️';
    }
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new SkiperaContent());
} else {
  new SkiperaContent();
}

} // End of skiperaInitialized check
