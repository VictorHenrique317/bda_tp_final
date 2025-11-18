import React, { useState, useEffect } from "react";

const MessageList = ({ messages, onMessageClick }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(20);
  const [localSearchQuery, setLocalSearchQuery] = useState("");

  useEffect(() => {
    setCurrentPage(1);
  }, [messages]);

  const filteredMessages = React.useMemo(() => {
    if (!localSearchQuery.trim()) {
      return messages;
    }

    const query = localSearchQuery.toLowerCase();
    return messages.filter(
      (message) =>
        message.message.toLowerCase().includes(query) ||
        message.sender.toLowerCase().includes(query)
    );
  }, [messages, localSearchQuery]);

  const totalPages = Math.ceil(filteredMessages.length / itemsPerPage);

  const paginatedMessages = React.useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    return filteredMessages.slice(start, end);
  }, [filteredMessages, currentPage, itemsPerPage]);

  const clearSearch = () => {
    setLocalSearchQuery("");
  };

  const selectMessage = (message) => {
    onMessageClick?.(message);
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  const prevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const nextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  return (
    <div className="message-list">
      <div className="search-bar">
        <input
          value={localSearchQuery}
          onChange={(e) => setLocalSearchQuery(e.target.value)}
          type="text"
          placeholder="Search messages..."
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
          paginatedMessages.map((message) => (
            <div
              key={message.id}
              className={`message-item ${
                message.similarity ? "highlighted" : ""
              }`}
              onClick={() => selectMessage(message)}
            >
              <div className="message-header">
                <span className="sender">{message.sender}</span>
                <span className="timestamp">
                  {formatTime(message.timestamp)}
                </span>
                {message.similarity && (
                  <span className="similarity">
                    Similarity: {(message.similarity * 100).toFixed(1)}%
                  </span>
                )}
              </div>

              <div className="message-content">{message.message}</div>

              {(message.sentiment !== null || message.similarity) && (
                <div className="message-meta">
                  {message.sentiment !== null && (
                    <span className="sentiment">
                      Sentiment: {message.sentiment.toFixed(2)}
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
          <button
            onClick={prevPage}
            disabled={currentPage === 1}
            className="page-btn"
          >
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
