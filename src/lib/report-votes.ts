/** Hlasovanie o hláseniach (klientsky bezpečný modul). */

export type VoteValue = -1 | 0 | 1;
export type VoteCounts = { likes: number; dislikes: number; mine: VoteValue };

export const NO_VOTES: VoteCounts = { likes: 0, dislikes: 0, mine: 0 };

/** Od koľkých palcov dole môže byť hlásenie falošné. */
export const DOUBT_MIN_DISLIKES = 3;

/** Dosť palcov dole a viac než palcov hore = hlásenie má preveriť admin. */
export const isDoubtful = (v: Pick<VoteCounts, "likes" | "dislikes">): boolean =>
  v.dislikes >= DOUBT_MIN_DISLIKES && v.dislikes > v.likes;

/** Súčty po zmene vlastného hlasu; opätovné ťuknutie na ten istý palec hlas zruší. */
export function withVote(v: VoteCounts, tapped: -1 | 1): VoteCounts {
  const mine: VoteValue = v.mine === tapped ? 0 : tapped;
  return {
    likes: v.likes - (v.mine === 1 ? 1 : 0) + (mine === 1 ? 1 : 0),
    dislikes: v.dislikes - (v.mine === -1 ? 1 : 0) + (mine === -1 ? 1 : 0),
    mine,
  };
}
