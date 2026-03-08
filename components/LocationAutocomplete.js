"use client";

import { useState, useEffect, useRef } from "react";
import { MapPin, Loader2 } from "lucide-react";

export default function LocationAutocomplete({ 
  value = "", 
  onChange, 
  placeholder = "Escribe una ciudad o país",
  onSelect,
  className = "",
  inputClassName = "text-[24px] md:text-[28px] pb-4" 
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const containerRef = useRef(null);
  const debounceTimer = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchSuggestions = async (query) => {
    if (!query || query.length < 3) {
      setSuggestions([]);
      setShowDropdown(false);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5&lang=es`);
      
      if (!res.ok) {
        setSuggestions([]);
        setShowDropdown(false);
        return;
      }
      
      const data = await res.json();
      const features = (data.features || []).map(f => {
        const p = f.properties;
        const name = p.name;
        const context = [p.state, p.country].filter(Boolean).join(", ");
        return {
          id: f.geometry.coordinates.join(","),
          name: name,
          full: context ? `${name}, ${context}` : name,
          city: p.city || p.name,
          country: p.country
        };
      });

      setSuggestions(features);
      setShowDropdown(features.length > 0);
    } catch (error) {
      console.error("Error fetching locations:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    if (onChange) onChange(val);

    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      fetchSuggestions(val);
    }, 300);
  };

  const handleSelect = (item) => {
    onSelect(item.full);
    setSuggestions([]);
    setShowDropdown(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (suggestions.length > 0 && showDropdown) {
        handleSelect(suggestions[0]);
      } else if (value && value.trim()) {
        onSelect(value.trim());
      }
    }
  };

  return (
    <div className={`relative w-full ${className}`} ref={containerRef}>
      <div className="relative flex items-center group">
        <input
          type="text"
          value={value}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => suggestions.length > 0 && setShowDropdown(true)}
          placeholder={placeholder}
          className={`w-full bg-transparent border-b-2 border-[var(--color-lumivi-accent)] font-light placeholder-[var(--color-lumivi-secondary)]/40 focus:outline-none focus:border-[var(--color-lumivi-primary)] transition-colors pr-10 ${inputClassName}`}
          autoComplete="off"
          autoFocus
        />
        <div className="absolute right-0 bottom-5 transition-all duration-300">
          {isLoading ? (
            <Loader2 size={24} className="animate-spin text-[var(--color-lumivi-copper)]" />
          ) : (
            <MapPin size={24} className={`transition-opacity duration-300 ${(value || "").length >= 3 ? 'opacity-100 text-[var(--color-lumivi-primary)]' : 'opacity-20 text-[var(--color-lumivi-secondary)]'}`} />
          )}
        </div>
      </div>

      {showDropdown && (
        <div className="absolute z-[100] w-full mt-2 bg-white rounded-[20px] shadow-2xl border border-[var(--color-lumivi-accent)]/30 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          {suggestions.map((item, idx) => (
            <button
              key={idx}
              onClick={() => handleSelect(item)}
              className="w-full text-left px-5 py-4 hover:bg-[var(--color-lumivi-accent)]/10 flex items-center gap-3 transition-colors border-b border-[var(--color-lumivi-accent)]/20 last:border-0"
            >
              <div className="w-8 h-8 rounded-full bg-[var(--color-lumivi-bg)] flex items-center justify-center flex-shrink-0">
                <MapPin size={16} className="text-[var(--color-lumivi-secondary)]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[16px] font-medium text-[var(--color-lumivi-primary)] truncate">{item.name}</p>
                <p className="text-[12px] text-[var(--color-lumivi-secondary)] truncate">
                  {item.full.replace(item.name + ", ", "")}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
