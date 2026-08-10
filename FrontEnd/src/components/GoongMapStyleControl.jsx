import React, { useState } from 'react';
import { Layers, Check } from 'lucide-react';
import '../styles/GoongMapStyleControl.css';

const STYLES = [
  { id: 'goong_map_web', name: 'Goong Map' },
  { id: 'goong_light_v2', name: 'Light' },
  { id: 'goong_map_dark', name: 'Dark' },
  { id: 'navigation_day', name: 'Nav Day' },
  { id: 'navigation_night', name: 'Nav Night' },
];

function GoongMapStyleControl({ currentStyle, onStyleChange }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="goong-style-control">
      <button
        className="goong-style-toggle"
        onClick={() => setIsOpen(!isOpen)}
        title="Đổi kiểu bản đồ"
        aria-label="Đổi kiểu bản đồ"
      >
        <Layers size={18} strokeWidth={2} />
      </button>

      {isOpen && (
        <div className="goong-style-menu">
          <div className="goong-style-header">Kiểu bản đồ</div>
          {STYLES.map((style) => (
            <button
              key={style.id}
              className={`goong-style-item ${currentStyle === style.id ? 'active' : ''}`}
              onClick={() => {
                onStyleChange(style.id);
                setIsOpen(false);
              }}
            >
              <span className="style-name">{style.name}</span>
              {currentStyle === style.id && <Check size={16} strokeWidth={2.5} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default GoongMapStyleControl;
