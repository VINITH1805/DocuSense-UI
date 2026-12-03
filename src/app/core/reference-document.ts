// The manual is already indexed in Neon. Replace this catalogue with GET /api/documents
// when the backend supports signed-in users and DocumentId.
export const referenceDocument = {
  fileName: 'Mainframe Network Configuration Manual.pdf',
  title: 'Mainframe Network Configuration Manual',
  department: 'IT Infrastructure',
  publicationDate: '14 October 1998',
  pages: 1,
  chunks: 2
} as const;

export const suggestedQuestions = [
  'Which port and protocol does the backup synchronization service use?',
  'Which department published the manual?',
  'At what time of day does the Backup Sync Service run?'
] as const;
