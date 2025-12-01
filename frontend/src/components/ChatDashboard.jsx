import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { chatAPI } from "../services/api";
import SentimentTimelineChart from "./SentimentTimelineChart";
import ClusterView from "./ClusterView";
import MessageList from "./MessageList";
import SentimentSummary from "./SentimentSummary";

const ChatDashboard = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [chatName, setChatName] = useState("");
  const [messages, setMessages] = useState([]);
  const [stats, setStats] = useState({});
  const [clusters, setClusters] = useState([]);

  const [selectedMessage, setSelectedMessage] = useState(null);
  const [similarMessages, setSimilarMessages] = useState([]);
  const [similarLoading, setSimilarLoading] = useState(false);

  // ================================================
  // Load chat data (wrapped in useCallback so polling works)
  // ================================================
  const loadChatData = useCallback(async () => {
    try {
      setLoading(true);

      const [messagesData, statsData, clustersData] = await Promise.all([
        chatAPI.getMessages(id),
        chatAPI.getChatStats(id),
        chatAPI.getClusters(id),
      ]);

      setMessages(messagesData);
      setStats(statsData);
      setClusters(clustersData);
      setChatName(`Chat ${id}`);

      // If clusters are missing, try forcing processing
      if (clustersData.length === 0) {
        try {
          await chatAPI.processChat(id);
          const newClusters = await chatAPI.getClusters(id);
          setClusters(newClusters);
        } catch (err) {
          console.warn("Failed to process chat for clusters:", err);
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load chat data");
    } finally {
      setLoading(false);
    }
  }, [id]);

  // ================================================
  // Run once when "id" changes
  // ================================================
  useEffect(() => {
    loadChatData();
  }, [id, loadChatData]);

  // ================================================
  // POLLING: fetch updates every 5 minutes
  // ================================================
  useEffect(() => {
    const interval = setInterval(() => {
      console.log("Polling: refreshing chat data...");
      loadChatData();
    }, 300_000); // 5 minutes

    return () => clearInterval(interval);
  }, [loadChatData]);

  // ================================================
  // On-click message similarity search
  // ================================================
  const showMessage = async (message) => {
    setSelectedMessage(message);
    setSimilarMessages([]);
    setSimilarLoading(true);

    try {
      const results = await chatAPI.searchMessages(id, message.message, 5);
      setSimilarMessages(results.filter((m) => m.id !== message.id));
    } catch (err) {
      console.error("Failed to fetch similar messages:", err);
    } finally {
      setSimilarLoading(false);
    }
  };

  const closeModal = () => {
    setSelectedMessage(null);
    setSimilarMessages([]);
  };

  const formatDateTime = (timestamp) =>
    new Date(timestamp).toLocaleString();

  // ================================================
  // Loading / Error states
  // ================================================
  if (loading) {
    return (
      <div className="dashboard">
        <div className="loading">
          <div className="spinner"></div>
          <p>Loading chat data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard">
        <div className="error">
          <h3>Error</h3>
          <p>{error}</p>
          <button onClick={() => navigate("/")} className="back-btn">
            ← Back to Upload
          </button>
        </div>
      </div>
    );
  }

  // ================================================
  // UI
  // ================================================
  return (
    <div className="dashboard">
      <div className="dashboard-content">
        <div className="dashboard-header">
          <h2>{chatName}</h2>
          <div className="chat-stats">
            <span className="stat">{stats.total_messages} messages</span>
            <span className="stat">
              {stats.sender_stats?.length || 0} participants
            </span>
          </div>
        </div>

        <div className="dashboard-grid">
          {/* Message Timeline */}
          <div className="chart-card">
            <h3>Message Timeline</h3>
            <SentimentTimelineChart messages={messages} />
          </div>

          {/* Sentiment Summary */}
          <div className="chart-card">
            <h3>Sentiment Trends</h3>
            <SentimentSummary messages={messages} />
          </div>

          {/* Cluster Visualization */}
          <div className="chart-card cluster-card">
            <h3>Message Clusters</h3>
            <ClusterView clusters={clusters} onMessageClick={showMessage} />
          </div>

          {/* Message List */}
          <div className="chart-card">
            <h3>Messages</h3>
            <MessageList messages={messages} onMessageClick={showMessage} />
          </div>
        </div>

        {/* Modal */}
        {selectedMessage && (
          <div className="modal-overlay" onClick={closeModal}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <h3>Message Details</h3>

              <div className="message-detail">
                <p><strong>Sender:</strong> {selectedMessage.sender}</p>
                <p><strong>Time:</strong> {formatDateTime(selectedMessage.timestamp)}</p>
                <p><strong>Message:</strong></p>
                <div className="message-text">{selectedMessage.message}</div>

                {selectedMessage.sentiment !== null && (
                  <p>
                    <strong>Sentiment:</strong>{" "}
                    {selectedMessage.sentiment.toFixed(2)}
                  </p>
                )}
              </div>

              {/* Similar Messages */}
              <div className="similar-messages-container">
                <h4>Similar Messages</h4>

                {similarLoading && <p>Loading similar messages...</p>}

                {!similarLoading && similarMessages.length === 0 && (
                  <p>No similar messages found.</p>
                )}

                {!similarLoading && similarMessages.length > 0 && (
                  <div className="similar-message-list">
                    {similarMessages.map((msg) => (
                      <div key={msg.id} className="similar-message-item">
                        <div className="message-header">
                          <span className="sender">{msg.sender}</span>
                          <span className="timestamp">
                            {formatDateTime(msg.timestamp)}
                          </span>
                          {msg.similarity && (
                            <span className="similarity">
                              {(msg.similarity * 100).toFixed(1)}%
                            </span>
                          )}
                        </div>
                        <div className="message-content">{msg.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button onClick={closeModal} className="close-btn">
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatDashboard;
