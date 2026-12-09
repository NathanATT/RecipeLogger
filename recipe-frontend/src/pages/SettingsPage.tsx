import React, { useState, useEffect} from 'react';
import type { FormEvent } from 'react'
import * as api from '../api/apiService';
import './SettingsPage.css'; 
import { LuSave, LuPlus, LuTrash2, LuSettings } from 'react-icons/lu';

// Use a more convenient array format for state management in the UI
type ConversionRule = {
  unit: string;
  grams: number;
};

const SettingsPage: React.FC = () => {
  const [conversions, setConversions] = useState<ConversionRule[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setIsLoading(true);
        const response = await api.getSettings();
        const settingsMap = response.data.customToGramConversions;
        
        // Convert the map from the API into an array 
        const settingsArray = Object.entries(settingsMap).map(([unit, grams]) => ({
          unit,
          grams,
        }));
        
        setConversions(settingsArray);
        setError(null);
      } catch (err) {
        setError("Failed to load settings.");
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSettings();
  }, []);

  const handleRuleChange = (index: number, field: 'unit' | 'grams', value: string) => {
    const updatedConversions = [...conversions];
    if (field === 'grams') {
      updatedConversions[index][field] = parseFloat(value) || 0;
    } else {
      updatedConversions[index][field] = value;
    }
    setConversions(updatedConversions);
  };

  const addConversionRule = () => {
    setConversions([...conversions, { unit: '', grams: 0 }]);
  };

  const removeConversionRule = (index: number) => {
    setConversions(conversions.filter((_, i) => i !== index));
  };

  const handleSaveChanges = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    // Convert the array of rules back into a map object for the API
    const conversionsMap: { [key: string]: number } = conversions.reduce((acc, rule) => {
      if (rule.unit.trim()) { // Only include rules with a unit name
        acc[rule.unit.trim().toLowerCase()] = rule.grams;
      }
      return acc;
    }, {} as { [key: string]: number });

    try {
      await api.updateSettings({ customToGramConversions: conversionsMap });
      setSuccessMessage("Settings saved successfully!");
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError("Failed to save settings. Please try again.");
      console.error(err);
    }
  };

  if (isLoading) return <div className="loading-spinner">Loading settings...</div>;

  return (
    <div className="page-container settings-page-container">
      <header className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="page-subtitle">Define custom unit-to-gram conversions for density-based measurements</p>
        </div>
      </header>

      <form className="card card-padded settings-card" onSubmit={handleSaveChanges}>
        <h2 className="card-title"><LuSettings /> Custom Conversions</h2>
        <p className="settings-description">
          Map custom units to their gram equivalent (e.g., "cup" of flour = 120g). These rules are used across all recipes for cost calculations.
        </p>

        <div className="settings-rules-list">
          {conversions.length === 0 && (
            <p className="settings-empty">No custom conversions yet. Add a rule to get started.</p>
          )}
          {conversions.map((rule, index) => (
            <div key={index} className="settings-rule-row">
              <input
                type="text"
                className="form-input" 
                placeholder="Unit name, e.g. cup"
                aria-label="Unit name"
                value={rule.unit}
                onChange={(e) => handleRuleChange(index, 'unit', e.target.value)}
                required
              />
              <span className="rule-equals" aria-hidden="true">=</span>
              <input
                type="number"
                step="0.01"
                className="form-input rule-grams" 
                placeholder="240"
                aria-label="Grams"
                value={rule.grams || ''}
                onChange={(e) => handleRuleChange(index, 'grams', e.target.value)}
                required
              />
              <span className="rule-unit" aria-hidden="true">g</span>
              <button
                type="button"
                className="icon-button delete"
                title="Remove rule"
                aria-label={`Remove ${rule.unit || 'rule'}`}
                onClick={() => removeConversionRule(index)}
              >
                <LuTrash2 />
              </button>
            </div>
          ))}
        </div>

        {error && <div className="error-message">{error}</div>}
        {successMessage && <div className="success-message">{successMessage}</div>}

        <div className="settings-actions">
          <button type="button" className="btn btn-ghost" onClick={addConversionRule}>
            <LuPlus /> Add Rule
          </button>
          <button type="submit" className="btn btn-primary">
            <LuSave /> Save Settings
          </button>
        </div>
      </form>
    </div>
  );
};

export default SettingsPage;