export enum AppView {
  ONBOARDING = 'ONBOARDING',
  SEARCH = 'SEARCH',
  NOTEBOOK = 'NOTEBOOK',
  STORY = 'STORY',
  FLASHCARDS = 'FLASHCARDS'
}

export enum SupportedLanguage {
  ENGLISH = 'English',
  CHINESE = 'Chinese (Mandarin)',
  SPANISH = 'Spanish',
  FRENCH = 'French',
  GERMAN = 'German',
  JAPANESE = 'Japanese',
  KOREAN = 'Korean',
  RUSSIAN = 'Russian',
  PORTUGUESE = 'Portuguese',
  ARABIC = 'Arabic'
}

export interface ExampleSentence {
  target: string;
  native: string;
}

export interface DictionaryEntry {
  id: string; // unique ID for React keys
  term: string; // The word/phrase searched
  definition: string; // Natural language definition in native lang
  examples: ExampleSentence[];
  funUsage: string; // The "chatty" explanation
  imageUrl?: string; // Base64 or URL
  timestamp: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface FlashcardProps {
  entry: DictionaryEntry;
  onFlip?: () => void;
}
