import React, { useEffect, useState } from "react";
import { chatAPI } from "../services/api"; // sua API para buscar mensagens

const POLLING_INTERVAL = 5 * 60 * 1000;

const SentimentSummary = ({ chatId }) => {
  const [messages, setMessages] = useState([]);
  const [summary, setSummary] = useState(null);

  // Função para buscar mensagens do backend
  const fetchMessages = async () => {
    try {
      const msgs = await chatAPI.getMessages(chatId);
      setMessages(msgs);
    } catch (err) {
      console.error("Failed to fetch messages:", err);
    }
  };

  // Polling automático
  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, POLLING_INTERVAL);
    return () => clearInterval(interval);
  }, [chatId]);

  // Calcular resumo de sentimentos
  useEffect(() => {
    if (!messages || messages.length === 0) {
      setSummary(null);
      return;
    }

    const messagesWithSentiment = messages.filter(
      (msg) =>
        msg.sentiment !== null &&
        msg.sentiment !== undefined &&
        msg.sender
    );

    if (messagesWithSentiment.length === 0) {
      setSummary(null);
      return;
    }

    const personGroups = {};
    messagesWithSentiment.forEach((msg) => {
      const person = msg.sender;
      if (!personGroups[person]) personGroups[person] = [];
      personGroups[person].push(msg.sentiment);
    });

    const personAverages = Object.entries(personGroups).map(
      ([person, sentiments]) => {
        const avg = sentiments.reduce((sum, s) => sum + s, 0) / sentiments.length;
        return { person, average: avg };
      }
    );

    const highest = personAverages.reduce((max, p) =>
      p.average > max.average ? p : max
    );
    const lowest = personAverages.reduce((min, p) =>
      p.average < min.average ? p : min
    );

    setSummary({
      highest,
      lowest,
      all: personAverages.sort((a, b) => b.average - a.average),
    });
  }, [messages]);

  if (!summary) {
    return <div className="no-data">No sentiment data available</div>;
  }

  return (
    <div className="sentiment-summary">
      <div className="sentiment-high-low">
        <div className="sentiment-card high">
          <h4>Highest Sentiment</h4>
          <p>
            <strong>{summary.highest.person}</strong>
          </p>
          <p>Average Sentiment: {summary.highest.average.toFixed(2)}</p>
        </div>

        <div className="sentiment-card low">
          <h4>Lowest Sentiment</h4>
          <p>
            <strong>{summary.lowest.person}</strong>
          </p>
          <p>Average Sentiment: {summary.lowest.average.toFixed(2)}</p>
        </div>
      </div>
    </div>
  );
};

export default SentimentSummary;
