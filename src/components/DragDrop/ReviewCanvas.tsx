import { useState } from "react";

import mapImage from "../../assets/map/map.png";
import ResultModal from "./ResultModal";
import {Zone} from "../../types";



type Props = {
  placements: Record<string, string>;
  showCorrect: boolean;
  onToggleCorrect: () => void;
  time: number;
  penalty: number;
  zones: Zone[];
  onReturnHome: () => void;
};

export default function ReviewCanvas({
  placements,
  showCorrect,
  onToggleCorrect,
  time,
  penalty,
  zones,
  onReturnHome,
}: Props) {
  const [showScore, setShowScore] = useState(false);

  return (
    <section className="map-section">
      <div className="map-header">
        <div className="review-title">
          {showCorrect ? "Correct Answers" : "Your Answers"}
        </div>

        <div style={{ display: "flex", gap: "12px" }}>
          <button className="btn-pill" onClick={onToggleCorrect}>
            {showCorrect ? "BACK" : "VIEW CORRECT ANSWERS"}
          </button>

          <button className="btn-pill" onClick={() => setShowScore(true)}>
            VIEW SCORE
          </button>

          <button className="btn-pill" onClick={onReturnHome}>
            RETURN HOME
          </button>
        </div>
      </div>

      <div className="map-canvas">
        <div className="map-frame">
          <img src={mapImage} className="map-image" draggable={false} />

          {zones.map((zone) => {
            const userLabel = placements[zone.id];
            const correctLabel = zone.answer;
            const isCorrect = userLabel === correctLabel;

            const shownLabel = showCorrect
              ? isCorrect
                ? userLabel
                : correctLabel
              : userLabel;

            const pillClass = showCorrect
              ? isCorrect
                ? "zone-result zone-correct"
                : "zone-result zone-correct-orange"
              : isCorrect
                ? "zone-result zone-correct"
                : "zone-result zone-wrong";

            return (
              <div
                key={zone.id}
                className="zone-hitbox"
                style={{
                  position: "absolute",
                  left: `${zone.leftPct * 100}%`,
                  top: `${zone.topPct * 100}%`, 
                  width: `${zone.widthPct * 100}%`,
                  height: `${zone.heightPct * 100}%`,
                  transform: "translate(-50%, -50%)",
                }}
              >
                {shownLabel && (
                  <div className={`zone-pill ${pillClass}`}>
                    {shownLabel}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {showScore && (
        <ResultModal
          time={time}
          penalty={penalty}
          title="Score Summary"
          actionLabel="CLOSE"
          onAction={() => setShowScore(false)}
        />
      )}
    </section>
  );
}