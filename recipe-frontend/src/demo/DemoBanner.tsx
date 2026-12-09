import React, { useEffect, useRef, useState } from 'react';
import { LuChevronDown, LuRotateCcw } from 'react-icons/lu';
import { resetDemoData } from './demoAdapter';

/** "Demo Mode" pill in the top bar, with a menu to restore the sample data. */
const DemoBanner: React.FC = () => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleReset = () => {
    if (window.confirm('Reset all demo data back to the sample recipes?')) {
      resetDemoData();
      window.location.reload();
    }
  };

  return (
    <div className="demo-menu" ref={ref}>
      <button
        type="button"
        className="demo-pill"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        Demo Mode <LuChevronDown />
      </button>
      {open && (
        <div className="demo-dropdown" role="menu">
          <strong>You're using demo data</strong>
          <p>Changes are saved only in this browser.</p>
          <button type="button" className="btn btn-outline btn-sm btn-block" role="menuitem" onClick={handleReset}>
            <LuRotateCcw /> Reset demo data
          </button>
        </div>
      )}
    </div>
  );
};

export default DemoBanner;
