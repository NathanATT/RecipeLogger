import React, { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { TutorialContext, TUTORIAL_SEEN_KEY } from './TutorialContext';
import Tutorial from './Tutorial';

const hasSeenTutorial = () => {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_KEY) === 'true';
  } catch {
    // Storage blocked (e.g. some private modes): don't nag on every load.
    return true;
  }
};

const markTutorialSeen = () => {
  try {
    localStorage.setItem(TUTORIAL_SEEN_KEY, 'true');
  } catch {
    /* ignore */
  }
};

/**
 * Shows the walkthrough automatically the first time the app is opened in this
 * browser, and lets any page reopen it through `useTutorial().openTutorial()`.
 * Must sit inside the Router, because steps move between pages.
 */
export const TutorialProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState<boolean>(() => !hasSeenTutorial());

  const openTutorial = useCallback(() => setIsOpen(true), []);
  const closeTutorial = useCallback(() => {
    markTutorialSeen();
    setIsOpen(false);
  }, []);

  const value = useMemo(() => ({ openTutorial }), [openTutorial]);

  return (
    <TutorialContext.Provider value={value}>
      {children}
      {isOpen && <Tutorial onClose={closeTutorial} />}
    </TutorialContext.Provider>
  );
};

export default TutorialProvider;
