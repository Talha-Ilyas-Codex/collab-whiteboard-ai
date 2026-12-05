import { memo, useMemo } from "react";
import type { Stroke } from "../types/board";
import { buildStrokeSvgPath } from "../utils/geometry";

interface StrokePathProps {
  stroke: Stroke;
}

const MemoizedStrokePath = memo(function MemoizedStrokePath({
  stroke,
}: StrokePathProps) {
  const pathData = useMemo(
    () => buildStrokeSvgPath(stroke.points, stroke.size),
    [stroke.points, stroke.size]
  );

  if (!pathData) {
    return null;
  }

  return <path d={pathData} fill={stroke.color} />;
});

const CommittedStrokes = memo(function CommittedStrokes({
  strokes,
}: {
  strokes: Stroke[];
}) {
  return (
    <>
      {strokes.map((stroke) => (
        <MemoizedStrokePath key={stroke.id} stroke={stroke} />
      ))}
    </>
  );
});

interface StrokeLayerProps {
  strokes: Stroke[];
  activeStroke: Stroke | null;
}

export function StrokeLayer({ strokes, activeStroke }: StrokeLayerProps) {
  const activePathData = useMemo(() => {
    if (!activeStroke) return "";
    return buildStrokeSvgPath(activeStroke.points, activeStroke.size);
  }, [activeStroke]);

  return (
    <svg className="stroke-layer" aria-hidden="true">
      <CommittedStrokes strokes={strokes} />
      {activeStroke && activePathData ? (
        <path d={activePathData} fill={activeStroke.color} />
      ) : null}
    </svg>
  );
}
