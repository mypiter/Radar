import React, { useMemo, useState, useRef, useCallback, useEffect } from 'react';
import { toPng } from 'html-to-image';

// --- Types ---

interface Axis {
  id: number;
  label: string;
  displayValue: string; // The text shown on the chart
  max: number; // Custom maximum value for this axis
}

interface Series {
  id: string;
  name: string;
  color: string;
  data: number[]; // Array of numbers (normalized 0.0 to 1.0 relative to axis max)
}

// --- Initial Data ---

const INITIAL_AXES: Axis[] = [
  { id: 1, label: '系统层面设计', displayValue: '15', max: 100 },
  { id: 2, label: '气源', displayValue: '10', max: 100 },
  { id: 3, label: '控制器改进', displayValue: '65', max: 100 },
  { id: 4, label: '气体用户优化', displayValue: '70', max: 100 },
  { id: 5, label: '储气罐', displayValue: '45', max: 100 },
  { id: 6, label: '气管及管路布局', displayValue: '25', max: 100 },
];

const INITIAL_SERIES: Series[] = [
  {
    id: 's1',
    name: '唐群',
    color: '#2EC7D6', // Cyan
    data: [0.15, 0.10, 0.65, 0.70, 0.45, 0.25],
  },
  {
    id: 's2',
    name: '安闻',
    color: '#8B5CF6', // Purple
    data: [0.05, 0.05, 0.30, 0.10, 0.45, 0.35],
  },
  {
    id: 's3',
    name: '比亚迪',
    color: '#F0655E', // Red
    data: [0.68, 0.10, 0.75, 0.10, 0.10, 0.40],
  },
];

// --- Helper Functions ---

const polarToCartesian = (centerX: number, centerY: number, radius: number, angleInDegrees: number) => {
  const angleInRadians = (angleInDegrees - 90) * (Math.PI / 180.0);
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
};

const hexToRgba = (hex: string, alpha: number) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

// --- Sub Components ---

interface DataControlProps {
  value: number; // Normalized value (0.0 - 1.0 usually, can be > 1.0)
  max: number;   // The max value of the axis
  onChange: (val: number) => void;
  color: string;
}

const DataControl: React.FC<DataControlProps> = ({ value, max, onChange, color }) => {
  // Local state to handle typing without jumping
  const [displayValue, setDisplayValue] = useState((value * max).toFixed(1));

  useEffect(() => {
    // Sync external changes to local state
    const currentNumeric = parseFloat(displayValue);
    const targetNumeric = parseFloat((value * max).toFixed(1));

    // Only update if there is a significant difference to avoid cursor jumping
    // or if the max changed which changes the calculated value
    if (isNaN(currentNumeric) || Math.abs(currentNumeric - targetNumeric) > 0.05) {
      setDisplayValue((value * max).toFixed(1));
    }
  }, [value, max]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputVal = e.target.value;
    setDisplayValue(inputVal);
    
    const parsed = parseFloat(inputVal);
    if (!isNaN(parsed) && max > 0) {
      // Allow values greater than max (overflow), but not negative
      const validVal = Math.max(0, parsed);
      onChange(validVal / max);
    }
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
     const val = parseFloat(e.target.value);
     setDisplayValue(val.toFixed(1)); 
     if (max > 0) {
       onChange(val / max);
     }
  };

  return (
    <div className="flex flex-col items-center justify-center gap-1 w-full">
      <input
        type="number"
        min="0"
        step="0.1"
        value={displayValue}
        onChange={handleInputChange}
        className="text-xs text-gray-500 font-mono w-16 text-center bg-transparent border border-transparent hover:border-gray-200 focus:bg-white focus:border-blue-400 focus:outline-none rounded transition-all px-1 py-0.5"
      />
      <input
        type="range"
        min="0"
        max={max}
        step={max / 100} // Dynamic step based on scale
        value={Math.min(max, value * max)} // Slider visual cap at max
        onChange={handleSliderChange}
        className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer"
        style={{ accentColor: color }}
      />
    </div>
  );
};

const GameRadarChart: React.FC = () => {
  const [axes, setAxes] = useState<Axis[]>(INITIAL_AXES);
  const [series, setSeries] = useState<Series[]>(INITIAL_SERIES);
  const chartRef = useRef<HTMLDivElement>(null);
  
  // Responsive Chart Dimensions
  const size = 320; 
  const centerX = size / 2;
  const centerY = size / 2;
  const radius = 90;
  const levels = 3;

  // --- Calculations ---

  const gridLevels = useMemo(() => {
    return Array.from({ length: levels }).map((_, levelIndex) => {
      const levelRadius = (radius / levels) * (levelIndex + 1);
      const points = axes.map((_, i) => {
        const angle = (360 / axes.length) * i;
        const { x, y } = polarToCartesian(centerX, centerY, levelRadius, angle);
        return `${x},${y}`;
      }).join(' ');
      return points;
    });
  }, [axes, centerX, centerY, radius, levels]);

  const axisLines = useMemo(() => {
    return axes.map((_, i) => {
      const angle = (360 / axes.length) * i;
      const start = { x: centerX, y: centerY };
      const end = polarToCartesian(centerX, centerY, radius, angle);
      return { start, end };
    });
  }, [axes, centerX, centerY, radius]);

  // --- Handlers ---

  const handleAxisChange = (index: number, field: keyof Axis, value: string | number) => {
    const newAxes = [...axes];
    // @ts-ignore
    newAxes[index] = { ...newAxes[index], [field]: value };
    setAxes(newAxes);
  };

  const handleScoreChange = (seriesIndex: number, axisIndex: number, value: number) => {
    const newSeries = [...series];
    const newData = [...newSeries[seriesIndex].data];
    newData[axisIndex] = value;
    newSeries[seriesIndex] = { ...newSeries[seriesIndex], data: newData };
    setSeries(newSeries);
  };

  const handleSeriesUpdate = (index: number, field: keyof Series, value: string) => {
    const newSeries = [...series];
    // @ts-ignore - simple dynamic assignment
    newSeries[index][field] = value;
    setSeries(newSeries);
  };

  const addSeries = () => {
    const id = `s${Date.now()}`;
    const newColor = '#' + Math.floor(Math.random()*16777215).toString(16);
    // Initialize with 0.5 normalized value (50%)
    setSeries([
      ...series,
      { id, name: '新维度', color: newColor, data: axes.map(() => 0.5) }
    ]);
  };

  const removeSeries = (index: number) => {
    setSeries(series.filter((_, i) => i !== index));
  };

  const downloadImage = useCallback(() => {
    if (chartRef.current === null) {
      return;
    }
    toPng(chartRef.current, { cacheBust: true, backgroundColor: '#ffffff', pixelRatio: 2 })
      .then((dataUrl) => {
        const link = document.createElement('a');
        link.download = 'radar-chart.png';
        link.href = dataUrl;
        link.click();
      })
      .catch((err) => {
        console.error('oops, something went wrong!', err);
      });
  }, [chartRef]);

  // CSS Grid Template
  // Columns: [Name] [DisplayValue] [Max] [Series 1] [Series 2] ...
  const gridTemplate = `140px 80px 70px repeat(${series.length}, 1fr)`;

  return (
    <div className="flex flex-col items-center w-full">
      
      {/* Top Controls */}
      <div className="w-full flex justify-end mb-4">
        <button 
          onClick={downloadImage}
          className="flex items-center gap-2 bg-gray-900 hover:bg-gray-800 text-white px-4 py-2 rounded-lg text-sm transition-colors shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          导出图片
        </button>
      </div>

      {/* --- CHART SECTION (Captured for Export) --- */}
      <div 
        ref={chartRef} 
        className="flex flex-col items-center w-full bg-white p-4 sm:p-8 rounded-xl overflow-hidden"
      >
        {/* Legend */}
        <div className="flex gap-4 sm:gap-6 mb-6 flex-wrap justify-center">
          {series.map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <div 
                className="w-3 h-3 rounded-sm shadow-sm"
                style={{ backgroundColor: s.color }}
              ></div>
              <span className="text-gray-600 text-sm font-medium">{s.name}</span>
            </div>
          ))}
        </div>

        {/* Radar Graphic */}
        <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute top-0 left-0">
            {/* Grid Lines */}
            {axisLines.map((line, i) => (
              <line
                key={`axis-${i}`}
                x1={line.start.x}
                y1={line.start.y}
                x2={line.end.x}
                y2={line.end.y}
                stroke="#E5E7EB"
                strokeWidth="1"
              />
            ))}
            {gridLevels.map((points, i) => (
              <polygon
                key={`grid-${i}`}
                points={points}
                fill="none"
                stroke="#E5E7EB"
                strokeWidth="1"
              />
            ))}

            {/* Series Polygons */}
            {series.map((s) => {
              const points = s.data.map((score, i) => {
                const angle = (360 / axes.length) * i;
                // score is normalized (0-1 usually). 
                // We use it directly as multiplier for radius. 
                // e.g. score 1.0 = 100% of radius. score 1.5 = 150% of radius.
                const { x, y } = polarToCartesian(centerX, centerY, radius * score, angle);
                return `${x},${y}`;
              }).join(' ');
              
              return (
                <polygon
                  key={s.id}
                  points={points}
                  fill={hexToRgba(s.color, 0.25)}
                  stroke={s.color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  className="transition-all duration-300 ease-out mix-blend-multiply"
                />
              );
            })}
          </svg>

          {/* Labels */}
          {axes.map((axis, i) => {
            const angle = (360 / axes.length) * i;
            const labelRadius = radius + 30; 
            const pos = polarToCartesian(centerX, centerY, labelRadius, angle);
            
            return (
              <div
                key={axis.id}
                className="absolute flex flex-col items-center text-center pointer-events-none"
                style={{
                  left: pos.x,
                  top: pos.y,
                  transform: 'translate(-50%, -50%)',
                  width: '100px', 
                }}
              >
                <span className="text-lg sm:text-xl font-medium text-gray-800 leading-tight">
                  {axis.displayValue}
                </span>
                <span className="text-xs sm:text-sm text-gray-400 mt-0.5 whitespace-pre-wrap leading-tight">
                  {axis.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      {/* --- END CHART SECTION --- */}

      {/* --- CONFIGURATION SECTION (Excluded from Export) --- */}
      <div className="w-full mt-6 border-t border-gray-100 pt-6">
        
        {/* Series Management Panel */}
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4 px-2">
            <h3 className="text-lg font-semibold text-gray-800">对比维度管理 (Series)</h3>
            <button onClick={addSeries} className="text-sm bg-blue-50 text-blue-600 px-3 py-1 rounded hover:bg-blue-100 font-medium">
              + 添加维度
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {series.map((s, idx) => (
              <div key={s.id} className="bg-gray-50 p-3 rounded-lg flex items-center gap-3 border border-transparent hover:border-gray-200 transition-colors">
                <input 
                  type="color" 
                  value={s.color}
                  onChange={(e) => handleSeriesUpdate(idx, 'color', e.target.value)}
                  className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent p-0 flex-shrink-0"
                />
                <input 
                  type="text" 
                  value={s.name}
                  onChange={(e) => handleSeriesUpdate(idx, 'name', e.target.value)}
                  className="bg-white border border-gray-200 text-sm rounded px-2 py-1 w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
                />
                <button 
                  onClick={() => removeSeries(idx)}
                  className="text-gray-400 hover:text-red-500 p-1 flex-shrink-0"
                  title="Remove"
                >
                  &times;
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Data Values Panel */}
        <h3 className="text-lg font-semibold text-gray-800 mb-4 px-2">详细数据 (Details)</h3>
        <div className="overflow-x-auto pb-4 -mx-4 sm:mx-0 px-4 sm:px-0">
          <div className="min-w-[700px]">
            {/* Table Header */}
            <div className="grid gap-4 px-3 mb-2 text-xs font-medium text-gray-400 uppercase tracking-wider items-center" 
                 style={{ gridTemplateColumns: gridTemplate }}>
              <div>维度名称</div>
              <div>显示值</div>
              <div>最大值</div>
              {series.map(s => (
                <div key={s.id} className="text-center truncate px-1" style={{ color: s.color }}>{s.name}</div>
              ))}
            </div>

            {/* Table Rows */}
            {axes.map((axis, axisIndex) => (
              <div 
                key={axis.id} 
                className="bg-gray-50 rounded-lg p-3 grid gap-4 items-center mb-3"
                style={{ gridTemplateColumns: gridTemplate }}
              >
                {/* Axis Label */}
                <input
                  type="text"
                  value={axis.label}
                  onChange={(e) => handleAxisChange(axisIndex, 'label', e.target.value)}
                  className="w-full bg-white border border-gray-200 text-gray-700 text-sm rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-400"
                  placeholder="Label"
                />
                
                {/* Display Value (Text Label) */}
                <input
                  type="text"
                  value={axis.displayValue}
                  onChange={(e) => handleAxisChange(axisIndex, 'displayValue', e.target.value)}
                  className="w-full bg-white border border-gray-200 text-gray-700 text-sm rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-400"
                  placeholder="Value Text"
                />

                {/* Max Value Input */}
                <input
                  type="number"
                  min="1"
                  value={axis.max}
                  onChange={(e) => handleAxisChange(axisIndex, 'max', parseFloat(e.target.value) || 100)}
                  className="w-full bg-white border border-gray-200 text-gray-700 text-sm rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-400 text-center"
                />

                {/* Dynamic Series Controls */}
                {series.map((s, seriesIndex) => (
                  <DataControl 
                    key={`${s.id}-${axis.id}`}
                    value={s.data[axisIndex]}
                    max={axis.max}
                    onChange={(val) => handleScoreChange(seriesIndex, axisIndex, val)}
                    color={s.color}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default GameRadarChart;