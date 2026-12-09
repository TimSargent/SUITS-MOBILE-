export const SMALL_STRAIGHT_BONUS=10;
export const SMALL_STRAIGHT_PLAYTEST_BONUS=18;
export function isSmallStraight(cards) {
  return Array.isArray(cards) && cards.length === 3 &&
    cards.includes(2) && cards.includes(3) && cards.includes(4);
}
export function smallStraightPoints(cards,cfg) {
  return cfg?.smallStraight===true && isSmallStraight(cards) ? (cfg.smallStraightBonus===SMALL_STRAIGHT_PLAYTEST_BONUS ? SMALL_STRAIGHT_PLAYTEST_BONUS : SMALL_STRAIGHT_BONUS) : 0;
}
