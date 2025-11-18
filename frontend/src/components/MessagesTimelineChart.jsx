import React, { useEffect, useRef, useState } from "react";
import { Chart, registerables } from "chart.js";

Chart.register(...registerables);

const MessagesTimelineChart = ({ messages }) => {
  const chartRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const [chartData, setChartData] = useState(null);

  useEffect(() => {
    processData();
  }, [messages]);

  useEffect(() => {
    renderChart();
    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
      }
    };
  }, [chartData]);

  const processData = () => {
    if (!messages || messages.length === 0) {
      setChartData(null);
      return;
    }

    // Group messages by date and sender
    const dateGroups = {};
    const senders = new Set();

    messages.forEach((msg) => {
      const date = new Date(msg.timestamp).toDateString();
      const sender = msg.sender;

      senders.add(sender);

      if (!dateGroups[date]) {
        dateGroups[date] = {};
      }

      if (!dateGroups[date][sender]) {
        dateGroups[date][sender] = 0;
      }

      dateGroups[date][sender]++;
    });

    // Sort dates
    const sortedDates = Object.keys(dateGroups).sort(
      (a, b) => new Date(a) - new Date(b)
    );

    // Create datasets for each sender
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
        data: sortedDates.map((date) => dateGroups[date][sender] || 0),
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
  };

  const renderChart = () => {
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
          title: {
            display: false,
          },
          legend: {
            position: "top",
            labels: {
              usePointStyle: true,
              padding: 20,
            },
          },
        },
        scales: {
          x: {
            title: {
              display: true,
              text: "Date",
            },
          },
          y: {
            title: {
              display: true,
              text: "Messages",
            },
            beginAtZero: true,
          },
        },
        interaction: {
          intersect: false,
          mode: "index",
        },
      },
    });
  };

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

export default MessagesTimelineChart;
