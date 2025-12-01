import React, { useEffect, useRef, useState } from "react";
import { Chart, registerables } from "chart.js";
import { chatAPI } from "../services/api"; // sua API para buscar mensagens

Chart.register(...registerables);

const POLLING_INTERVAL = 5 * 60 * 1000;

const SentimentTimelineChart = ({ chatId }) => {
  const chartRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const [messages, setMessages] = useState([]);
  const [chartData, setChartData] = useState(null);

  // Polling: busca mensagens do backend a cada intervalo
  const fetchMessages = async () => {
    try {
      const msgs = await chatAPI.getMessages(chatId);
      setMessages(msgs);
    } catch (err) {
      console.error("Failed to fetch messages:", err);
    }
  };

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, POLLING_INTERVAL);
    return () => clearInterval(interval);
  }, [chatId]);

  // Processa os dados para o gráfico
  useEffect(() => {
    if (!messages || messages.length === 0) {
      setChartData(null);
      return;
    }

    const sumSentiment = {};
    const countSentiment = {};
    const senders = new Set();

    messages.forEach((msg) => {
      if (msg.sentiment === null || msg.sentiment === undefined) return;

      const date = new Date(msg.timestamp).toDateString();
      const sender = msg.sender;

      senders.add(sender);

      if (!sumSentiment[date]) {
        sumSentiment[date] = {};
        countSentiment[date] = {};
      }

      if (!sumSentiment[date][sender]) {
        sumSentiment[date][sender] = 0;
        countSentiment[date][sender] = 0;
      }

      sumSentiment[date][sender] += msg.sentiment;
      countSentiment[date][sender]++;
    });

    const sortedDates = Object.keys(countSentiment).sort(
      (a, b) => new Date(a) - new Date(b)
    );

    const datasets = Array.from(senders).map((sender, index) => {
      const colors = [
        "#075e54",
        "#128c7e",
        "#25d366",
        "#dcf8c6",
        "#34b7f1",
        "#ff6b6b",
        "#4ecdc4",
        "#45b7d1",
        "#96ceb4",
        "#feca57",
      ];

      return {
        label: sender,
        data: sortedDates.map(
          (date) =>
            (sumSentiment[date][sender] / countSentiment[date][sender]) || 0
        ),
        backgroundColor: colors[index % colors.length] + "40",
        borderColor: colors[index % colors.length],
        borderWidth: 2,
        fill: false,
      };
    });

    setChartData({
      labels: sortedDates,
      datasets: datasets,
    });
  }, [messages]);

  // Renderiza o gráfico
  useEffect(() => {
    if (!chartData || !chartRef.current) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    const ctx = chartRef.current.getContext("2d");

    chartInstanceRef.current = new Chart(ctx, {
      type: "line",
      data: chartData,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: { display: false },
          legend: { position: "top", labels: { usePointStyle: true, padding: 20 } },
        },
        scales: {
          x: { title: { display: true, text: "Date" } },
          y: { title: { display: true, text: "Average Sentiment" }, beginAtZero: true },
        },
        interaction: { intersect: false, mode: "index" },
      },
    });
  }, [chartData]);

  return (
    <div className="timeline-chart">
      {!chartData ? (
        <div className="no-data">No timeline data available</div>
      ) : (
        <canvas ref={chartRef}></canvas>
      )}
    </div>
  );
};

export default SentimentTimelineChart;
