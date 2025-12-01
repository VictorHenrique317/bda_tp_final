import React, { useEffect, useRef, useState } from "react";
import { Chart, registerables } from "chart.js";

Chart.register(...registerables);

const MessagesTimelineChart = ({ messages }) => {
  const chartRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const [chartData, setChartData] = useState(null);

  useEffect(() => {
    if (!messages || messages.length === 0) {
      setChartData(null);
      return;
    }

    const dateGroups = {};
    const senders = new Set();

    messages.forEach((msg) => {
      const date = new Date(msg.timestamp).toDateString();
      const sender = msg.sender;

      senders.add(sender);

      if (!dateGroups[date]) dateGroups[date] = {};
      if (!dateGroups[date][sender]) dateGroups[date][sender] = 0;
      dateGroups[date][sender]++;
    });

    const sortedDates = Object.keys(dateGroups).sort(
      (a, b) => new Date(a) - new Date(b)
    );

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

    const datasets = Array.from(senders).map((sender, index) => ({
      label: sender,
      data: sortedDates.map((date) => dateGroups[date][sender] || 0),
      backgroundColor: colors[index % colors.length] + "40",
      borderColor: colors[index % colors.length],
      borderWidth: 2,
      fill: false,
      tension: 0.3, // suaviza as linhas
      pointRadius: 3,
      pointHoverRadius: 6,
    }));

    setChartData({ labels: sortedDates, datasets });
  }, [messages]);

  useEffect(() => {
    if (!chartData || !chartRef.current) return;

    if (chartInstanceRef.current) chartInstanceRef.current.destroy();

    const ctx = chartRef.current.getContext("2d");

    chartInstanceRef.current = new Chart(ctx, {
      type: "line",
      data: chartData,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "top", labels: { usePointStyle: true, padding: 20 } },
        },
        scales: {
          x: { title: { display: true, text: "Date" } },
          y: { title: { display: true, text: "Messages" }, beginAtZero: true },
        },
        interaction: { intersect: false, mode: "index" },
      },
    });

    return () => chartInstanceRef.current?.destroy();
  }, [chartData]);

  return (
    <div className="timeline-chart" style={{ height: "300px" }}>
      {!chartData ? (
        <div className="no-data">No timeline data available</div>
      ) : (
        <canvas ref={chartRef}></canvas>
      )}
    </div>
  );
};

export default MessagesTimelineChart;
