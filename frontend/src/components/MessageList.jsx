import React, { useState, useEffect, useMemo } from "react";

const MessageList = ({ messages, onMessageClick }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(20);
  const [localSearchQuery, setLocalSearchQuery] = useState("");

  useEffect(() => {
    setCurrentPage(1); // Reset page when messages change
  }, [messages]);

  const filteredMessages = useMemo(() => {
    if (!localSearchQuery.trim()) return messages;
    const query = localSearchQuery.toLowerCase();
    return messages.filter(
      (m) =>
        m.message.toLowerCase().includes(query) ||
        m.sender.toLowerCase().includes(query)
    );
  }, [messages, localSearchQuery]);

  const totalPages = Math.ceil(filteredMessages.length / itemsPerPage);

  const paginatedMessages = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredMessages.slice(start, start + itemsPerPage);
  }, [filteredMessages, currentPage, itemsPerPage]);

  const clearSearch = () => setLocalSearchQuery("");
  const selectMessage = (message) => onMessageClick?.(message);
  const formatTime = (ts) => new Date(ts).toLocaleString();
  const prevPage = () => currentPage > 1 && setCurrentPage(currentPage - 1);
  const nextPage = () => currentPage < totalPages && setCurrentPage(currentPage + 1);

  return (
    <div className="message-list">
      <div className="search-bar">
        <input
          type="text"
          placeholder="Search messages..."
          value={localSearchQuery}
          onChange={(e) => setLocalSearchQuery(e.target.value)}
          className="search-input"
        />
        {localSearchQuery && (
          <button onClick={clearSearch} className="clear-btn">
            Clear
          </button>
        )}
      </div>

      {filteredMessages.length > 0 && (
        <div className="message-stats">
          Showing {filteredMessages.length} of {messages.length} messages
        </div>
      )}

      <div className="messages-container">
        {filteredMessages.length === 0 ? (
          <div className="no-messages">
            {localSearchQuery
              ? "No messages match your search"
              : "No messages available"}
          </div>
        ) : (
          paginatedMessages.map((m) => (
            <div
              key={m.id}
              className={`message-item ${m.similarity ? "highlighted" : ""}`}
              onClick={() => selectMessage(m)}
            >
              <div className="message-header">
                <span className="sender">{m.sender}</span>
                <span className="timestamp">{formatTime(m.timestamp)}</span>
                {m.similarity && (
                  <span className="similarity">
                    Similarity: {(m.similarity * 100).toFixed(1)}%
                  </span>
                )}
              </div>

              <div className="message-content">{m.message}</div>

              {(m.sentiment !== null || m.similarity) && (
                <div className="message-meta">
                  {m.sentiment !== null && (
                    <span className="sentiment">
                      Sentiment: {m.sentiment.toFixed(2)}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <button onClick={prevPage} disabled={currentPage === 1} className="page-btn">
            Previous
          </button>
          <span className="page-info">
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={nextPage}
            disabled={currentPage === totalPages}
            className="page-btn"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};

export default MessageList;
