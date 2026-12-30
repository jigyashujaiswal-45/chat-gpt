import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { io } from 'socket.io-client'
import ThemeSwitcher from '../components/ThemeSwitcher'

const STORAGE_KEY = 'nexora-chat-workspace-v1'
const SESSION_USER_KEY = 'nexora-user'
const API_URL = 'https://chat-gpt-clone-1yzl.onrender.com'

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `chat-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function readSessionUser() {
  try {
    const user = JSON.parse(sessionStorage.getItem(SESSION_USER_KEY) || 'null')
    return user && (user.id || user._id) && user.email ? user : null
  } catch (error) {
    console.error('Unable to restore signed-in user:', error)
    return null
  }
}

function readWorkspace(userId) {
  if (!userId) return { conversations: [], activeChatId: null }

  try {
    const saved = JSON.parse(localStorage.getItem(`${STORAGE_KEY}:${userId}`) || 'null')
    if (saved && Array.isArray(saved.conversations)) {
      return {
        conversations: saved.conversations,
        activeChatId: saved.activeChatId ?? null,
      }
    }
  } catch (error) {
    console.error('Unable to restore saved conversations:', error)
  }

  return { conversations: [], activeChatId: null }
}

function makeMessage(role, content) {
  return {
    id: createId(),
    role,
    content,
    createdAt: new Date().toISOString(),
  }
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function SendIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M17 3 9.2 17l-1.6-5.7L2 9.7 17 3Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
      <path d="m7.6 11.3 4.1-4.1" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    </svg>
  )
}

function MenuIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M10 4v12M4 10h12" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    </svg>
  )
}

function SparkleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 28 28" fill="none">
      <path d="m14 2 2.8 8.2L25 13l-8.2 2.8L14 24l-2.8-8.2L3 13l8.2-2.8L14 2Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.6" />
      <path d="m22 18 .9 2.6 2.6.9-2.6.9L22 25l-.9-2.6-2.6-.9 2.6-.9L22 18Z" fill="currentColor" />
    </svg>
  )
}

async function createBackendChat(title) {
  const response = await axios.post(
    `${API_URL}/api/chat`,
    { title },
    { withCredentials: true },
  )
  const chat = response.data?.chat
  if (!chat?._id) {
    throw new Error('The server did not return the created chat.')
  }

  const timestamp = chat.lastActivity || new Date().toISOString()
  return {
    id: chat._id,
    title: chat.title,
    messages: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

function Home() {
  const [user] = useState(readSessionUser)
  const userId = user?.id || user?._id
  const [workspace, setWorkspace] = useState(() => readWorkspace(userId))
  const [draft, setDraft] = useState('')
  const [pendingChatId, setPendingChatId] = useState(null)
  const [creatingChat, setCreatingChat] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [connectionState, setConnectionState] = useState('connecting')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const textareaRef = useRef(null)
  const messagesEndRef = useRef(null)
  const socketRef = useRef(null)
  const pendingRequestRef = useRef(null)
  const navigate = useNavigate()

  const activeChat = workspace.conversations.find(
    (conversation) => conversation.id === workspace.activeChatId,
  )
  const sortedConversations = [...workspace.conversations].sort(
    (first, second) => new Date(second.updatedAt) - new Date(first.updatedAt),
  )
  const isSubmitting = pendingChatId !== null || creatingChat

  useEffect(() => {
    if (!userId) return

    try {
      localStorage.setItem(`${STORAGE_KEY}:${userId}`, JSON.stringify(workspace))
    } catch (error) {
      console.error('Unable to save conversations:', error)
    }
  }, [userId, workspace])

  useEffect(() => {
    if (!userId) return undefined

    const socket = io(API_URL, {
      transports: ['websocket'],
      withCredentials: true,
    })
    socketRef.current = socket

    socket.on('connect', () => setConnectionState('connected'))
    socket.on('disconnect', () => setConnectionState('disconnected'))
    socket.on('connect_error', (error) => {
      console.error('AI connection failed:', error)
      setConnectionState('disconnected')
    })
    socket.on('ai-response', (payload) => {
      const pendingRequest = pendingRequestRef.current
      if (!pendingRequest || payload?.chat !== pendingRequest.chatId) return

      window.clearTimeout(pendingRequest.timeoutId)
      pendingRequestRef.current = null
      setPendingChatId(null)
      setRequestError('')
      setWorkspace((current) => ({
        ...current,
        conversations: current.conversations.map((conversation) =>
          conversation.id === payload.chat
            ? {
              ...conversation,
              updatedAt: new Date().toISOString(),
              messages: [...conversation.messages, makeMessage('model', payload.content)],
            }
            : conversation,
        ),
      }))
      textareaRef.current?.focus()
    })
    socket.on('ai-error', (payload) => {
      const pendingRequest = pendingRequestRef.current
      if (!pendingRequest || payload?.chat !== pendingRequest.chatId) return

      window.clearTimeout(pendingRequest.timeoutId)
      pendingRequestRef.current = null
      setPendingChatId(null)
      setRequestError(payload.message || 'Unable to process this message. Please try again.')
    })

    return () => {
      if (pendingRequestRef.current) {
        window.clearTimeout(pendingRequestRef.current.timeoutId)
        pendingRequestRef.current = null
      }
      socket.disconnect()
      socketRef.current = null
    }
  }, [userId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [activeChat?.messages, pendingChatId])

  function handleRequestFailure(error, fallbackMessage) {
    console.error(fallbackMessage, error)
    if (error.response?.status === 401) {
      sessionStorage.removeItem(SESSION_USER_KEY)
      navigate('/login', { replace: true })
      return
    }
    setRequestError(error.response?.data?.message || fallbackMessage)
  }
  async function handleLogout() {
    try {
      await axios.post(
        `${API_URL}/api/auth/logout`,
        {},
        { withCredentials: true }
      )

      sessionStorage.removeItem(SESSION_USER_KEY)
      navigate('/login', { replace: true })

    } catch (error) {
      console.error('Logout failed:', error)
      setRequestError('Unable to logout. Please try again.')
    }
  }

  async function startNewChat() {
    if (creatingChat) return
    setRequestError('')
    setCreatingChat(true)

    try {
      const conversation = await createBackendChat('New chat')
      setWorkspace((current) => ({
        conversations: [conversation, ...current.conversations],
        activeChatId: conversation.id,
      }))
      setMobileMenuOpen(false)
      textareaRef.current?.focus()
    } catch (error) {
      handleRequestFailure(error, 'Could not create a chat. Please try again.')
    } finally {
      setCreatingChat(false)
    }
  }

  async function sendMessage(value = draft) {
    const content = value.trim()
    if (!content || isSubmitting) return
    if (!socketRef.current?.connected) {
      setRequestError('The AI service is not connected. Please check the backend and try again.')
      return
    }

    let conversation = workspace.conversations.find(
      (item) => item.id === workspace.activeChatId,
    )
    setRequestError('')
    setCreatingChat(!conversation)
    try {
      if (!conversation) {
        const title = content.replace(/\s+/g, ' ').slice(0, 48)
        conversation = await createBackendChat(title || 'New chat')
      }

      const chatId = conversation.id
      const now = new Date().toISOString()
      const userMessage = makeMessage('user', content)
      setWorkspace((current) => {
        const exists = current.conversations.some((item) => item.id === chatId)
        const conversations = exists
          ? current.conversations.map((item) => item.id === chatId
            ? {
              ...item,
              updatedAt: now,
              messages: [...item.messages, userMessage],
            }
            : item)
          : [{ ...conversation, updatedAt: now, messages: [userMessage] }, ...current.conversations]

        return { conversations, activeChatId: chatId }
      })
      setDraft('')
      if (textareaRef.current) textareaRef.current.style.height = 'auto'
      setPendingChatId(chatId)
      const timeoutId = window.setTimeout(() => {
        if (pendingRequestRef.current?.chatId !== chatId) return
        pendingRequestRef.current = null
        setPendingChatId(null)
        setRequestError('The backend did not return an AI response. Please try again.')
      }, 20000)
      pendingRequestRef.current = { chatId, timeoutId }
      socketRef.current.emit('ai-message', { chat: chatId, content })
    } catch (error) {
      handleRequestFailure(error, 'Could not send your message. Please try again.')
    } finally {
      setCreatingChat(false)
      if (!pendingRequestRef.current) setPendingChatId(null)
      textareaRef.current?.focus()
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    void sendMessage()
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void sendMessage()
    }
  }

  function handleDraftChange(event) {
    setDraft(event.target.value)
    event.target.style.height = 'auto'
    event.target.style.height = `${Math.min(event.target.scrollHeight, 144)}px`
  }

  function selectConversation(conversationId) {
    setWorkspace((current) => ({ ...current, activeChatId: conversationId }))
    setMobileMenuOpen(false)
  }

  if (!user) {
    return (
      <main className="page-shell">
        <header className="site-header">
          <Link className="brand" to="/">
            <span className="brand-mark" aria-hidden="true">N</span>
            Nexora
          </Link>
          <nav aria-label="Account" className="site-nav">
            <ThemeSwitcher />
            <Link to="/login">Log in</Link>
            <Link className="button button-small" to="/register">Create account</Link>
          </nav>
        </header>
        <section className="home-content">
          <p className="eyebrow">A calmer way to think</p>
          <h1>Your ideas deserve room to grow.</h1>
          <p className="page-description">
            Create an account to start thoughtful conversations with Nexora and keep your workspace close at hand.
          </p>
          <div className="home-actions">
            <Link className="button" to="/register">Get started</Link>
            <Link className="text-link" to="/login">I already have an account</Link>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="chat-app">
      <button
        aria-label="Close conversation menu"
        className={`chat-scrim ${mobileMenuOpen ? 'is-visible' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
        tabIndex={mobileMenuOpen ? 0 : -1}
        type="button"
      />

      <aside className={`chat-sidebar ${mobileMenuOpen ? 'is-open' : ''} ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
        <div className="sidebar-heading">
          <Link className="brand chat-brand" to="/" aria-label="Nexora home">
            <span className="brand-mark" aria-hidden="true">N</span>
            <span className="sidebar-label">Nexora</span>
          </Link>
          <button
            aria-label="Close conversation menu"
            className="icon-button mobile-sidebar-close"
            onClick={() => setMobileMenuOpen(false)}
            type="button"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        {workspace.conversations.length > 0 && (
          <button
            className="new-chat-button"
            onClick={startNewChat}
            type="button"
          >
            <PlusIcon />
            <span className="sidebar-label">New chat</span>
          </button>
        )}

        <div className="conversation-section">
          <p className="sidebar-section-label">Chats on this device</p>
          <nav aria-label="Previous conversations" className="conversation-list">
            {sortedConversations.map((conversation) => (
              <button
                aria-current={conversation.id === workspace.activeChatId ? 'page' : undefined}
                className={`conversation-item ${conversation.id === workspace.activeChatId ? 'is-active' : ''}`}
                key={conversation.id}
                onClick={() => selectConversation(conversation.id)}
                title={conversation.title}
                type="button"
              >
                <span aria-hidden="true" className="conversation-icon">◌</span>
                <span className="conversation-title sidebar-label">{conversation.title}</span>
              </button>
            ))}
            {workspace.conversations.length === 0 && (
              <p className="empty-history sidebar-label">Your chats will show up here.</p>
            )}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-login" title={user.email}>
            <span aria-hidden="true" className="login-avatar">
              {user.fullName?.firstName?.charAt(0)?.toUpperCase() || user.email.charAt(0).toUpperCase()}
            </span>
            <span className="sidebar-label">{user.fullName?.firstName || user.email}</span>
          </div>
          <button
            className="logout-button"
            onClick={handleLogout}
            title="Logout"
            type="button"
          >
            <span className="logout-icon">↪</span>
            <span className="sidebar-label">Logout</span>
          </button>
          <button
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="icon-button desktop-sidebar-toggle"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            type="button"
          >
            <span aria-hidden="true">{sidebarCollapsed ? '›' : '‹'}</span>
          </button>
        </div>
      </aside>

      <section className="chat-main">
        <header className="chat-topbar">
          <button
            aria-label="Open conversation menu"
            className="icon-button mobile-menu-button"
            onClick={() => setMobileMenuOpen(true)}
            type="button"
          >
            <MenuIcon />
          </button>
          <button
            aria-label="New chat"
            className="icon-button topbar-new-chat"
            disabled={creatingChat}
            onClick={startNewChat}
            title="New chat"
            type="button"
          >
            <PlusIcon />
          </button>
          <div className="chat-topbar-title">
            <span className="chat-model-indicator" aria-hidden="true" />
            <span>{activeChat?.title || 'Nexora AI'}</span>
          </div>
          <ThemeSwitcher />
          <span className="local-preview-badge">
            {connectionState === 'connected' ? 'AI connected' : connectionState === 'connecting' ? 'Connecting…' : 'AI unavailable'}
          </span>
        </header>

        <div aria-label="Conversation messages" className="chat-messages" role="log" aria-live="polite">
          {requestError && <p className="chat-error-banner" role="alert">{requestError}</p>}
          {(!activeChat || activeChat.messages.length === 0) ? (
            <div className="chat-welcome">
              <div className="welcome-icon"><SparkleIcon /></div>
              <p className="eyebrow">Your thoughtful AI companion</p>
              <h1>What would you like to explore?</h1>
              <p className="welcome-description">
                Ask a question, work through an idea, or start with one of these.
              </p>
              <div className="suggestion-grid">
                {[
                  'Help me plan a focused week',
                  'Explain a complex idea simply',
                  'Brainstorm creative project ideas',
                  'Help me write a thoughtful message',
                ].map((prompt) => (
                  <button
                    className="suggestion-card"
                    key={prompt}
                    onClick={() => void sendMessage(prompt)}
                    type="button"
                  >
                    <span>{prompt}</span>
                    <span aria-hidden="true">↗</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="message-list">
              {activeChat.messages.map((message) => (
                <article className={`message-row message-${message.role}`} key={message.id}>
                  {message.role === 'model' && (
                    <span aria-hidden="true" className="assistant-avatar">N</span>
                  )}
                  <div className="message-content">
                    <div className="message-meta">
                      <span>{message.role === 'user' ? 'You' : message.role === 'model' ? 'Nexora' : 'Notice'}</span>
                      <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                    </div>
                    <p>{message.content}</p>
                  </div>
                </article>
              ))}
              {pendingChatId === activeChat.id && (
                <div aria-label="Nexora is thinking" className="message-row message-model loading-row" role="status">
                  <span aria-hidden="true" className="assistant-avatar">N</span>
                  <div className="typing-indicator"><i /><i /><i /></div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <div className="chat-composer-area">
          <form className="chat-composer" onSubmit={handleSubmit}>
            <label className="visually-hidden" htmlFor="chat-input">Message Nexora</label>
            <textarea
              autoComplete="off"
              id="chat-input"
              maxLength={8000}
              onChange={handleDraftChange}
              onKeyDown={handleKeyDown}
              placeholder="Message Nexora..."
              ref={textareaRef}
              rows={1}
              value={draft}
            />
            <div className="composer-bottom">
              <span className="composer-hint">Shift + Enter for a new line</span>
              <button
                aria-label="Send message"
                className="send-button"
                disabled={!draft.trim() || isSubmitting}
                type="submit"
              >
                <SendIcon />
              </button>
            </div>
          </form>
          <p className="chat-disclaimer">
            Nexora can make mistakes. Chat history is saved on this device.
          </p>
        </div>
      </section>
    </main>
  )
}

export default Home
