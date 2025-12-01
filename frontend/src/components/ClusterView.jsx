import React, { useState, useEffect, useRef, useCallback } from "react";

const POLLING_INTERVAL = 60 * 5 * 1000;

const ClusterView = ({ clusters: initialClusters, onMessageClick, fetchClusters }) => {
  const [colorBy, setColorBy] = useState("sender");
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [senderColors, setSenderColors] = useState({});
  const [scaledClusters, setScaledClusters] = useState([]);
  const [svgDims, setSvgDims] = useState({ width: 0, height: 0 });
  const [clusters, setClusters] = useState(initialClusters || []);

  const svgRef = useRef(null);
  const zoomGroupRef = useRef(null);

  // --- Resize Observer ---
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || !entries.length) return;
      const { width, height } = entries[0].contentRect;
      setSvgDims({ width, height });
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    });

    resizeObserver.observe(svg);

    const rect = svg.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setSvgDims({ width: rect.width, height: rect.height });
      svg.setAttribute("viewBox", `0 0 ${rect.width} ${rect.height}`);
    }

    return () => resizeObserver.unobserve(svg);
  }, []);

  // --- Polling for clusters ---
  useEffect(() => {
    const interval = setInterval(async () => {
      if (fetchClusters) {
        try {
          const newClusters = await fetchClusters();
          setClusters(newClusters);
        } catch (error) {
          console.error("Failed to fetch clusters:", error);
        }
      }
    }, POLLING_INTERVAL);

    return () => clearInterval(interval);
  }, [fetchClusters]);

  // --- Reset and rescale whenever clusters change ---
  useEffect(() => {
    if (!clusters || clusters.length === 0 || svgDims.width === 0 || svgDims.height === 0) {
      setScaledClusters([]);
      return;
    }

    // Reset transform and selection
    setTransform({ x: 0, y: 0, scale: 1 });
    setSelectedPoint(null);

    initializeColors();

    const xs = clusters.map((c) => c.x);
    const ys = clusters.map((c) => c.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const dataWidth = maxX - minX;
    const dataHeight = maxY - minY;
    const PADDING = Math.min(50, svgDims.width * 0.1, svgDims.height * 0.1);
    const scaleX = (svgDims.width - 2 * PADDING) / (dataWidth || 1);
    const scaleY = (svgDims.height - 2 * PADDING) / (dataHeight || 1);
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (svgDims.width - 2 * PADDING - dataWidth * scale) / 2;
    const offsetY = (svgDims.height - 2 * PADDING - dataHeight * scale) / 2;

    const newScaledClusters = clusters.map((point) => ({
      ...point,
      scaledX: PADDING + offsetX + (point.x - minX) * scale,
      scaledY: PADDING + offsetY + (point.y - minY) * scale,
    }));

    setScaledClusters(newScaledClusters);
  }, [clusters, svgDims]);

  // --- Colors ---
  const initializeColors = () => {
    const senders = [...new Set(clusters.map((c) => c.sender))];
    const colors = [
      "#075e54", "#128c7e", "#25d366", "#dcf8c6", "#34b7f1",
      "#ff6b6b", "#4ecdc4", "#45b7d1", "#96ceb4", "#feca57",
    ];
    const colorMap = {};
    senders.forEach((sender, idx) => {
      colorMap[sender] = colors[idx % colors.length];
    });
    setSenderColors(colorMap);
  };

  const getPointColor = (point) => {
    switch (colorBy) {
      case "sender": return senderColors[point.sender] || "#666";
      case "sentiment":
        if (point.sentiment === null) return "#999";
        const intensity = Math.abs(point.sentiment);
        const hue = point.sentiment > 0 ? 120 : 0;
        return `hsl(${hue}, 70%, ${50 + intensity * 30}%)`;
      default: return "#666";
    }
  };

  const getPointStroke = (point) => selectedPoint === point ? "#000" : "none";

  const selectPoint = (point) => {
    setSelectedPoint(point);
    onMessageClick?.(point);
  };

  // --- Pan ---
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const startPan = (event) => {
    if (event.target.tagName === "circle") return;
    setIsPanning(true);
    setPanStart({ x: event.clientX, y: event.clientY });
  };
  const pan = (event) => {
    if (!isPanning) return;
    const dx = event.clientX - panStart.x;
    const dy = event.clientY - panStart.y;
    setTransform((prev) => ({ ...prev, x: prev.x + dx, y: prev.y + dy }));
    setPanStart({ x: event.clientX, y: event.clientY });
  };
  const endPan = () => setIsPanning(false);

  // --- Zoom ---
  const handleZoom = useCallback(
    (event) => {
      event.preventDefault();
      if (!svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;
      const zoomFactor = event.deltaY > 0 ? 0.9 : 1.1;

      setTransform((prev) => {
        const { x, y, scale } = prev;
        const newScale = Math.max(0.1, Math.min(scale * zoomFactor, 20));
        const newX = mouseX - (mouseX - x) * (newScale / scale);
        const newY = mouseY - (mouseY - y) * (newScale / scale);
        return { x: newX, y: newY, scale: newScale };
      });
    },
    []
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.addEventListener("wheel", handleZoom, { passive: false });
    return () => svg.removeEventListener("wheel", handleZoom);
  }, [handleZoom]);

  const resetZoom = () => setTransform({ x: 0, y: 0, scale: 1 });
  const updateTransform = () => {
    if (zoomGroupRef.current) {
      zoomGroupRef.current.style.transform = `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`;
    }
  };
  useEffect(updateTransform, [transform]);

  return (
    <div className="cluster-view">
      {!clusters || clusters.length === 0 ? (
        <div className="no-data">
          No cluster data available. Processing may be in progress...
        </div>
      ) : (
        <div className="cluster-container">
          <div className="cluster-controls">
            <label>
              Color by:
              <select value={colorBy} onChange={(e) => setColorBy(e.target.value)}>
                <option value="sender">Sender</option>
                <option value="sentiment">Sentiment</option>
              </select>
            </label>
            <button onClick={resetZoom} className="reset-btn">
              Reset Zoom
            </button>
          </div>
          <svg
            ref={svgRef}
            className="cluster-svg"
            onMouseDown={startPan}
            onMouseMove={pan}
            onMouseUp={endPan}
            onMouseLeave={endPan}
          >
            <g ref={zoomGroupRef}>
              {scaledClusters.map((point, idx) => (
                <circle
                  key={idx}
                  cx={point.scaledX}
                  cy={point.scaledY}
                  r={4 / Math.sqrt(transform.scale)}
                  fill={getPointColor(point)}
                  stroke={getPointStroke(point)}
                  strokeWidth="1"
                  className="cluster-point"
                  onClick={() => selectPoint(point)}
                />
              ))}
            </g>
          </svg>
        </div>
      )}
    </div>
  );
};

export default ClusterView;
