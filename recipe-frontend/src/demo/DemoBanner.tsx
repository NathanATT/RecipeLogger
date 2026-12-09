import React from 'react';
import { resetDemoData } from './demoAdapter';

/** Sidebar note shown in demo mode, with a way to restore the sample data. */
const DemoBanner: React.FC = () => {
  const handleReset = () => {
    if (window.confirm('Reset all demo data back to the sample recipes?')) {
      resetDemoData();
      window.location.reload();
    }
  };

  return (
    <div className="demo-banner">
      <strong>Demo mode</strong>
      <p>Changes are saved only in this browser.</p>
      <button type="button" onClick={handleReset}>
        Reset demo data
      </button>
    </div>
  );
};

export default DemoBanner;
