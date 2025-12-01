import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { chatAPI } from '../services/api'
import '../styles/ChatUpload.css'

const ChatUpload = () => {
  const [isDragOver, setIsDragOver] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [recentChats, setRecentChats] = useState([])
  const fileInputRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    loadRecentChats()
  }, [])

  // ==========================
  // POLLING - update recent chats every 5 minutes
  // ==========================
  useEffect(() => {
    const interval = setInterval(() => {
      console.log("Polling recent chats...");
      loadRecentChats()
    }, 300_000) // 5 minutes

    return () => clearInterval(interval)
  }, [])

  const triggerFileInput = () => {
    fileInputRef.current?.click()
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragOver(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setIsDragOver(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragOver(false)

    const dt = e.dataTransfer
    if (dt?.items && dt.items.length > 0) {
      const item = Array.from(dt.items).find(it => it.kind === 'file')
      if (item) {
        const file = item.getAsFile()
        if (file) uploadFile(file)
        return
      }
    }

    if (dt?.files && dt.files.length > 0) {
      uploadFile(dt.files[0])
    }
  }

  const handleFileSelect = (e) => {
    const file = e.target.files[0]
    if (file) uploadFile(file)
  }

  const uploadFile = async (file) => {
    if (!file.name.endsWith('.txt')) {
      setError('Please select a .txt file')
      return
    }

    setIsUploading(true)
    setError(null)
    setSuccess(null)

    try {
      const result = await chatAPI.uploadChat(file)
      setSuccess(result)

      if (fileInputRef.current) fileInputRef.current.value = ''

      await loadRecentChats()
    } catch (error) {
      setError(error.response?.data?.error || 'Upload failed')
    } finally {
      setIsUploading(false)
    }
  }

  const loadRecentChats = async () => {
    try {
      const chats = await chatAPI.getChats()
      setRecentChats(chats)
    } catch (error) {
      console.error('Failed to load recent chats:', error)
    }
  }

  const viewChat = (chatId) => {
    navigate(`/chat/${chatId}`)
  }

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString()
  }

  return (
    <div className="upload-container">
      <div className="upload-card">
        <h2>Upload WhatsApp Chat</h2>
        <p className="upload-description">
          Upload a WhatsApp chat export file (.txt) to analyze and visualize your conversations.
        </p>

        <div 
          className={`upload-area ${isDragOver ? 'drag-over' : ''} ${isUploading ? 'uploading' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={triggerFileInput}
        >
          {!isUploading ? (
            <div className="upload-content">
              <div className="upload-icon">📁</div>
              <p className="upload-text">
                {isDragOver ? 'Drop your file here' : 'Click to upload or drag and drop'}
              </p>
              <p className="upload-hint">WhatsApp .txt files only</p>
            </div>
          ) : (
            <div className="upload-progress">
              <div className="spinner"></div>
              <p>Processing your chat...</p>
            </div>
          )}
        </div>

        <input 
          ref={fileInputRef}
          type="file"
          accept=".txt"
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />

        {error && (
          <div className="error-message">{error}</div>
        )}

        {success && (
          <div className="success-message">
            <p>✅ Chat uploaded successfully!</p>
            <p>{success.message_count} messages processed</p>
            <button 
              onClick={() => navigate(`/chat/${success.chat_id}`)}
              className="view-chat-btn"
            >
              View Chat Analysis
            </button>
          </div>
        )}
      </div>

      {recentChats.length > 0 && (
        <div className="recent-chats">
          <h3>Recent Chats</h3>
          <div className="chat-list">
            {recentChats.map(chat => (
              <div 
                key={chat.id}
                className="chat-item"
                onClick={() => viewChat(chat.id)}
              >
                <div className="chat-info">
                  <h4>{chat.name}</h4>
                  <p>{chat.message_count} messages</p>
                  <p className="chat-date">{formatDate(chat.created_at)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default ChatUpload;
