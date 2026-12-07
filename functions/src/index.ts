import { initializeApp } from 'firebase-admin/app';

initializeApp();

export { alertOnMessage } from './alerts';
export { assignVariant } from './experiment';
export { computeMatches } from './matching';
export { approveOfferLetter, listOfferLetters, rejectOfferLetter } from './offerLetters';
export { getTeamStats, listSponsorInquiries } from './team';
export { confirmVerificationCode, sendVerificationCode } from './verification';
