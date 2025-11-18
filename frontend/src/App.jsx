import React from 'react'
import { Routes, Route, Link } from 'react-router-dom'
import ChatUpload from './components/ChatUpload'
import ChatDashboard from './components/ChatDashboard'

function App() {
  return (
    <div id="app">
      <nav className="navbar">
        <div className="nav-container">
          <h1 className="nav-title">WhatsApp Chat Visualizer</h1>
          <Link to="/" className="nav-link">Upload</Link>
        </div>
      </nav>
      
      <main className="main-content">
        <Routes>
          <Route path="/" element={<ChatUpload />} />
          <Route path="/chat/:id" element={<ChatDashboard />} />
        </Routes>
      </main>
    </div>
  )
}

export default App



