// Shared by the character's server endpoints and its browser code.
export type Turn = { role: 'user' | 'assistant'; content: string };
export type TurnState = 'open' | 'closing';
export const MAX_VISITOR_MESSAGES = 5;
export const MAX_MESSAGE_CHARS = 500;
/** Character replies can run longer than visitor messages */
export const MAX_REPLY_CHARS = 2000;
