// src/pages/Team/BeaconPoints/BeaconPointsPage.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";

import OptionsPanel from "../../components/DragDrop/OptionsPanel";
import MapCanvas from "../../components/DragDrop/MapCanvas";
import ResultModal from "../../components/DragDrop/ResultModal";
import ReviewCanvas from "../../components/DragDrop/ReviewCanvas";

import { loadBeaconPoints } from "../../data/beaconpoints.api";
import { useGameTimer } from "../../hooks/useGameTimer";

import { saveAllTeams } from "../../data/leaderboard.api";
import { toLeaderboardFields } from "../../data/leaderBoardConverter";

type LocationState = {
  teams: { id: string; name: string }[];
  topicCode: string;
};

const BASE_SECONDS = 600; // 10mins

//score is time given - time used

function timeToScore(totalSeconds: number) {
  return Math.max(0, BASE_SECONDS - totalSeconds);
}

// accepts "MM:SS" or "HH:MM:SS"
function parseTimeToSeconds(time: string): number {
  const s = String(time ?? "").trim();
  if (!s) return 0;

  const parts = s.split(":").map((x) => Number(x));
  if (parts.some((n) => Number.isNaN(n))) return 0;

  if (parts.length === 2) {
    const [mm, ss] = parts;
    return mm * 60 + ss;
  }
  if (parts.length === 3) {
    const [hh, mm, ss] = parts;
    return hh * 3600 + mm * 60 + ss;
  }
  return 0;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

export default function BeaconPointsPage(props: {
  navigate: (to: string) => void;
  gameId: "beaconpoints";
}) {
  const loc = useLocation();
  const nav = loc.state as LocationState | null;

  const { mode } = useParams<{ mode: string }>();
  const [placements, setPlacements] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);

  const [zones, setZones] = useState<any[]>([]);
  const [penalty, setPenalty] = useState(0);
  const [incorrectZones, setIncorrectZones] = useState<string[]>([]);
  const [correctZones, setCorrectZones] = useState<string[]>([]);

  const [timerKey, setTimerKey] = useState(0);

  // review flow
  const [reviewMode, setReviewMode] = useState(false);
  const [showCorrect, setShowCorrect] = useState(false);


  const savedKeyRef = useRef<string | null>(null);

  const usedLabels = useMemo(() => Object.values(placements), [placements]);
  const rawTime = useGameTimer(running, timerKey) as unknown;

  const elapsedSeconds =
    typeof rawTime === "number"
      ? rawTime
      : parseTimeToSeconds(String(rawTime ?? "00:00"));

  if (!nav?.teams?.length || !nav.topicCode) {
    return <Navigate to="/home" replace />;
  }
  const team = nav.teams[0];
  const topicCode = nav.topicCode;

  const handleDrop = (targetZoneId: string, label: string, fromZoneId?: string) => {
    setPlacements((prev) => {
      const next = { ...prev };

      // move: remove from old zone
      if (fromZoneId && fromZoneId !== targetZoneId) {
        if (next[fromZoneId] === label) delete next[fromZoneId];
      }

      // place into target (replace allowed)
      next[targetZoneId] = label;
      return next;
    });

    // start timer on first drop
    setRunning((prev) => (prev ? prev : true));

    // clear highlights if user changes that zone
    setIncorrectZones((prev) => prev.filter((z) => z !== targetZoneId));
    setCorrectZones((prev) => prev.filter((z) => z !== targetZoneId));
  };

  const persistLeaderboard = async (finalSeconds: number, penalty: number) => {
    if (mode !== "aosx") return;

    const { course, topic } = toLeaderboardFields(mode, topicCode);
    const score = timeToScore(finalSeconds + penalty);

    // console.log("[BeaconPoints] Saving:", { course, topic, team: team.name, score });

    await saveAllTeams(course, topic, [{ name: team.name, score }]);
    // console.log("[BeaconPoints] Saved OK");
  };

  useEffect(() => {
  async function run() {
    try {
      const data = await loadBeaconPoints(topicCode);
      setZones(
        data.map((z) => ({
          id: z.id,
          answer: z.answer,
          leftPct: Number(z.left_pct),
          topPct: Number(z.top_pct),
          widthPct: Number(z.width_pct),
          heightPct: Number(z.height_pct),
        }))
      );
    } catch (e) {
      console.error("Failed loading beacon points:", e);
    }
  }

  run();
}, [topicCode]);

  const handleFinish = async () => {
    const wrong: string[] = [];
    const correct: string[] = [];

    const answers = Object.fromEntries(
      zones.map((z) => [z.id, z.answer])
    );

    Object.entries(answers).forEach(([zone, ans]) =>  {
      if (placements[zone] === ans) correct.push(zone);
      else wrong.push(zone);
    });

    const penaltySeconds = wrong.length * 5; 
    setPenalty(penaltySeconds);

    setIncorrectZones(wrong);
    setCorrectZones(correct);

    setRunning(false);
    setFinished(true);

    const saveKey = `${mode}:${topicCode}:${team.name}:${elapsedSeconds}`;

    if (savedKeyRef.current === saveKey) return;

    savedKeyRef.current = saveKey;

    try {
      await persistLeaderboard(elapsedSeconds, penaltySeconds);
    } catch (e) {
      console.error("Failed to save BeaconPoints leaderboard:", e);
      savedKeyRef.current = null;
    }
  };

  
  const handleClear = () => {
    setPlacements({});
    setIncorrectZones([]);
    setCorrectZones([]);
  };

  const handleViewCorrect = () => {
    setReviewMode(true);
    setShowCorrect(false);
  };

  const handleRetry = () => {
    setPlacements({});
    setIncorrectZones([]);
    setCorrectZones([]);
    setFinished(false);
    setReviewMode(false);
    setShowCorrect(false);
    setPenalty(0);
    setRunning(false);
    setTimerKey((prev) => prev + 1);
    savedKeyRef.current = null;
  };

  const handleToggleCorrect = () => setShowCorrect((prev) => !prev);

    const options = useMemo(() => {
    return shuffle(zones).map((z) => ({
      id: z.id,
      label: z.answer,
    }));
  }, [zones]);


  if (reviewMode) {
    return (
      <ReviewCanvas
        placements={placements}
        showCorrect={showCorrect}
        onToggleCorrect={handleToggleCorrect}
        onReturnHome={() => props.navigate("/home")}
        time={Math.floor(elapsedSeconds)} 
        penalty={penalty}
        zones={zones}
      />
    );
  }


  return (
    <div className="game-root">
      <OptionsPanel usedLabels={usedLabels} options={options} />

      <MapCanvas
        placements={placements}
        incorrectZones={incorrectZones}
        correctZones={correctZones}
        onDrop={handleDrop}
        time={Math.floor(elapsedSeconds)} 
        onFinish={handleFinish}
        onClear={handleClear}
        zones={zones}
      />

      {finished && (
        <ResultModal
          time={Math.floor(elapsedSeconds)} 
          penalty={penalty}
          title="Exercise Completed"
          actionLabel="View Correct Answers"
          onAction={handleViewCorrect}
        />
      )}
    </div>
  );
}
