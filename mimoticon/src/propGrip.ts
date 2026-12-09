import { heartCushion, replyPoses } from './catalog';
import { defaultTuning, tuneAnchors, type Drawing, type PropGrip } from './model';

type Point = readonly [number, number];
type GripPoints = Readonly<Record<PropGrip, Point>>;
const hands: Partial<Record<number, GripPoints>> = {
  0: { left: [29, 80], right: [78, 56] },
  1: { left: [21, 57], right: [79, 57] },
  2: { left: [44, 76], right: [56, 76] },
  3: { left: [23, 76], right: [77, 78] },
  4: { left: [24, 69], right: [68, 79] },
  5: { left: [23, 60], right: [77, 60] },
  [replyPoses.invite]: { left: [16, 63], right: [67, 77] },
  [replyPoses.cheer]: { left: [24, 79], right: [84, 42] },
  [replyPoses.offer]: { left: [43, 78], right: [57, 78] },
  [replyPoses.point]: { left: [27, 77], right: [88, 54] },
  [replyPoses.cup]: { left: [40, 78], right: [60, 78] },
  [replyPoses.pour]: { left: [40, 78], right: [68, 70] },
  [replyPoses.fold]: { left: [42, 78], right: [58, 78] },
  [replyPoses.focusFold]: { left: [44, 80], right: [56, 80] },
  [replyPoses.launch]: { left: [23, 75], right: [84, 52] },
  [replyPoses.letterHold]: { left: [37, 81], right: [64, 76] },
  [replyPoses.shySend]: { left: [40, 83], right: [63, 76] },
  [replyPoses.checkTime]: { left: [24, 68], right: [66, 75] },
  [replyPoses.letterLeap]: { left: [39, 78], right: [66, 71] },
  [replyPoses.squeezeHug]: { left: [40, 77], right: [60, 76] },
};

// Each point is the part of the stock drawing that meets the hand, such as a cup handle.
const handles: Partial<Record<number, Point>> = {
  1: [9, 82], 2: [14, 82], 3: [22, 78], 4: [27, 63], 5: [12, 76],
  6: [15, 81], 7: [14, 84], 8: [24, 77], 9: [17, 82], 10: [16, 82],
  11: [15, 78], 12: [66, 78], 13: [87, 72], 14: [44, 81], 15: [81, 47],
  16: [37, 80], 17: [62, 69], 18: [61, 81], 19: [22, 82], 20: [82, 49],
  21: [20, 79], 22: [81, 76], [heartCushion]: [40, 79],
};

function getGripPoints(drawing: Drawing) {
  if (drawing.ink?.pose || drawing.ink?.prop) return;
  const palm = hands[drawing.parts.pose];
  const handle = handles[drawing.parts.prop];
  if (palm && handle) return { palm, handle };
}

export function getGripSupport(drawing: Drawing) {
  return Boolean(getGripPoints(drawing));
}

export function getPropGripOffset(drawing: Drawing): Point | undefined {
  const points = getGripPoints(drawing);
  if (!drawing.propGrip || !points) return undefined;
  const [x, y] = points.palm[drawing.propGrip];
  const [handleX, handleY] = points.handle;
  const body = drawing.tuning?.body ?? defaultTuning;
  const item = drawing.tuning?.prop ?? defaultTuning;
  const [bodyX, bodyY] = tuneAnchors.body;
  const [propX, propY] = tuneAnchors.prop;
  return [
    bodyX + body.x + (x - bodyX) * body.scale / 100 - (propX + (handleX - propX) * item.scale / 100),
    bodyY + body.y + (y - bodyY) * body.scale / 100 - (propY + (handleY - propY) * item.scale / 100),
  ];
}
