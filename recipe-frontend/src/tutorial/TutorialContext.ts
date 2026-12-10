import { createContext, useContext } from 'react';

export interface TutorialContextType {
  /** Open the walkthrough from the first step. */
  openTutorial: () => void;
}

export const TutorialContext = createContext<TutorialContextType | undefined>(undefined);

/** localStorage key that records the walkthrough has been seen (finished or skipped). */
export const TUTORIAL_SEEN_KEY = 'recipelogger.tutorialSeen.v1';

export const useTutorial = () => {
  const context = useContext(TutorialContext);
  if (context === undefined) {
    throw new Error('useTutorial must be used within a TutorialProvider');
  }
  return context;
};
