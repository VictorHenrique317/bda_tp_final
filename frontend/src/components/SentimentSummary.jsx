import React, { useEffect, useState } from "react";

const SentimentSummary = ({ messages }) => {
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    if (!messages || messages.length === 0) {
      setSummary(null);
      return;
    }

    // Filter messages that have sentiment and a sender/person field
    const messagesWithSentiment = messages.filter(
      (msg) =>
        msg.sentiment !== null && msg.sentiment !== undefined && msg.sender
    );

    if (messagesWithSentiment.length === 0) {
      setSummary(null);
      return;
    }

    // Group by sender/person
    const personGroups = {};

    messagesWithSentiment.forEach((msg) => {
      const person = msg.sender; // or msg.userName / msg.author depending on your data
      if (!personGroups[person]) {
        personGroups[person] = [];
      }
      personGroups[person].push(msg.sentiment);
    });

    // Calculate averages
    const personAverages = Object.entries(personGroups).map(
      ([person, sentiments]) => {
        const avg =
          sentiments.reduce((sum, s) => sum + s, 0) / sentiments.length;
        return { person, average: avg };
      }
    );

    // Calculate global average
    const globalAverage = personAverages.reduce((sum, s) => sum + s, 0);

    // Find highest and lowest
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
