"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, MapPin, Sparkles, Navigation } from "lucide-react";

export default function SuggestionDetail() {
  const router = useRouter();
  const [sessionData, setSessionData] = useState(null);
  const [currentData, setCurrentData] = useState(null);
  const [imageUrl, setImageUrl] = useState('');

  useEffect(() => {
    const saved = sessionStorage.getItem("zhi_explore_suggestion");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setSessionData(parsed);
        setCurrentData(parsed);
      } catch (e) {
        console.error("Error parsing suggestion data");
      }
    } else {
      router.push("/dashboard");
    }
  }, [router]);

  // Load photo for the current active suggestion
  useEffect(() => {
    async function loadPhoto() {
      if (currentData) {
        if (currentData.photoUrl) {
          setImageUrl(currentData.photoUrl);
          return;
        }
        setImageUrl('');
        const { getPlacePhotoUrl } = await import('../../../utils/aiUtils');
        const query = currentData.map_query || `${currentData.place_name}, ${currentData.city || ''}`;
        try {
          const url = await getPlacePhotoUrl(query);
          setImageUrl(url);
          setCurrentData(prev => ({ ...prev, photoUrl: url }));
          setSessionData(prev => {
            if (!prev) return prev;
            if (prev.place_name === currentData.place_name) {
              return { ...prev, photoUrl: url };
            }
            if (prev.alternatives) {
              const updatedAlts = prev.alternatives.map(a =>
                a.place_name === currentData.place_name ? { ...a, photoUrl: url } : a
              );
              return { ...prev, alternatives: updatedAlts };
            }
            return prev;
          });
        } catch (err) {
          console.error("Zhi: Photo Error:", err);
          setImageUrl(`https://images.unsplash.com/photo-1542037104857-ffbb0b9155fb?auto=format&fit=crop&w=1200&q=80`);
        }
      }
    }
    loadPhoto();
  }, [currentData?.place_name]);

  // Load photos for alternatives in background
  useEffect(() => {
    async function loadAlternativePhotos() {
      if (sessionData?.alternatives) {
        const { getPlacePhotoUrl } = await import('../../../utils/aiUtils');
        const needsUpdate = sessionData.alternatives.some(alt => !alt.photoUrl);
        if (!needsUpdate) return;

        const updatedAlts = [...sessionData.alternatives];
        let changed = false;
        for (let i = 0; i < updatedAlts.length; i++) {
          if (!updatedAlts[i].photoUrl) {
            const query = updatedAlts[i].map_query || `${updatedAlts[i].place_name}, ${currentData?.city || ''}`;
            try {
              const url = await getPlacePhotoUrl(query);
              if (url) {
                updatedAlts[i].photoUrl = url;
                changed = true;
              }
            } catch (e) {
              console.error("Error fetching alt photo", e);
            }
          }
        }
        if (changed) {
          setSessionData(current => ({ ...current, alternatives: updatedAlts }));
          sessionStorage.setItem("zhi_explore_suggestion", JSON.stringify({ ...sessionData, alternatives: updatedAlts }));
        }
      }
    }
    loadAlternativePhotos();
  }, [sessionData?.alternatives?.length, currentData?.city]);

  if (!sessionData || !currentData) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-lumivi-bg)' }}>
        <p style={{ color: 'var(--color-lumivi-primary)', opacity: 0.5, fontWeight: 300, letterSpacing: '0.1em', fontSize: '13px', textTransform: 'uppercase' }}
          className="animate-pulse">
          Cargando recomendación...
        </p>
      </div>
    );
  }

  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(currentData.map_query || currentData.place_name)}`;

  // Build alternatives list (show others, plus the original if viewing an alt)
  const altList = [];
  if (sessionData.alternatives) {
    sessionData.alternatives.forEach((alt, idx) => {
      if (alt.place_name !== currentData.place_name) {
        altList.push({ ...alt, key: `alt-${idx}` });
      }
    });
  }
  if (currentData.place_name !== sessionData.place_name) {
    altList.push({ ...sessionData, key: 'original' });
  }

  return (
    <div className="fade-in" style={{ minHeight: '100vh', background: 'var(--color-lumivi-bg)', color: 'var(--color-lumivi-primary)', paddingBottom: '140px' }}>

      {/* Fixed Back Header */}
      <header style={{ position: 'fixed', top: 0, left: 0, right: 0, padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 30 }}>
        <button
          onClick={() => router.back()}
          style={{
            width: 40, height: 40, borderRadius: '50%',
            background: 'rgba(255,255,255,0.2)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'white', border: '1px solid rgba(255,255,255,0.2)',
            cursor: 'pointer', transition: 'background 0.2s'
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.3)'}
          onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.2)'}
        >
          <ArrowLeft size={18} />
        </button>
      </header>

      {/* Hero Image — full bleed, tall */}
      <div style={{ position: 'relative', width: '100%', height: '58vh', overflow: 'hidden', background: 'var(--color-lumivi-accent, #2a4a7f)' }}>
        {imageUrl ? (
          <img
            key={imageUrl}
            src={imageUrl}
            alt={currentData.place_name}
            className="animate-fade-in"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            onError={e => {
              e.target.onerror = null;
              e.target.src = "https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?auto=format&fit=crop&w=800&q=80";
            }}
          />
        ) : (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <p className="animate-pulse" style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.25em', color: 'rgba(255,255,255,0.4)', fontWeight: 500 }}>
              Buscando Horizonte...
            </p>
          </div>
        )}
        {/* Gradient overlay */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, var(--color-lumivi-bg) 0%, rgba(0,0,0,0.15) 50%, transparent 100%)', pointerEvents: 'none' }} />
      </div>

      {/* Content Container — overlaps hero */}
      <main style={{ padding: '0 20px', marginTop: '-64px', position: 'relative', zIndex: 10, maxWidth: '640px', margin: '0 auto', marginTop: '-64px' }}>

        {/* Title Card */}
        <div style={{
          background: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          borderRadius: '28px',
          padding: '28px',
          boxShadow: '0 24px 60px rgba(0,0,0,0.10)',
          border: '1px solid rgba(255,255,255,0.6)',
          margin: '0 4px 24px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Sparkles size={14} color="var(--color-lumivi-copper, #c07b3c)" className="animate-pulse" />
            <span style={{ fontSize: '10px', color: 'var(--color-lumivi-copper, #c07b3c)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.25em' }}>
              Zhi AI Suggestion
            </span>
          </div>
          <h1 style={{ fontSize: '28px', fontWeight: 500, lineHeight: 1.2, color: 'var(--color-lumivi-primary)', marginBottom: 10, fontFamily: "'Playfair Display', serif" }}>
            {currentData.place_name}
          </h1>
          <div style={{ height: 1, background: 'linear-gradient(to right, rgba(var(--color-lumivi-accent-rgb, 42,74,127),0.3), transparent)', marginBottom: 14 }} />
          <p style={{ fontSize: '15px', color: 'var(--color-lumivi-secondary)', fontStyle: 'italic', lineHeight: 1.6 }}>
            &quot;{currentData.short_suggestion}&quot;
          </p>
        </div>

        {/* Description */}
        <section style={{ padding: '0 8px 28px' }}>
          <h3 style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-lumivi-sand, #c9a96e)', textTransform: 'uppercase', letterSpacing: '0.2em', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 16, height: 1, background: 'var(--color-lumivi-sand, #c9a96e)' }} />
            Tu Experiencia
          </h3>
          <p style={{ fontSize: '17px', color: 'var(--color-lumivi-primary)', opacity: 0.88, fontWeight: 300, lineHeight: 1.7 }}>
            {currentData.description}
          </p>
        </section>

        {/* Alternatives — "Tres sugerencias más" */}
        {altList.length > 0 && (
          <section style={{ padding: '0 8px' }}>
            <h3 style={{ fontSize: '11px', fontWeight: 700, color: 'rgba(var(--color-lumivi-primary-rgb, 15,35,75), 0.4)', textTransform: 'uppercase', letterSpacing: '0.2em', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 16, height: 1, background: 'rgba(15,35,75,0.15)' }} />
              Tres sugerencias más
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: altList.length === 1 ? '1fr' : 'repeat(auto-fill, minmax(180px, 1fr))', gap: '14px' }}>
              {altList.map((alt) => {
                const altMapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(alt.map_query || alt.place_name)}`;
                return (
                  <div
                    key={alt.key}
                    style={{
                      borderRadius: '22px',
                      overflow: 'hidden',
                      background: 'rgba(255,255,255,0.6)',
                      border: '1px solid rgba(255,255,255,0.4)',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
                      cursor: 'pointer',
                      transition: 'transform 0.25s ease, box-shadow 0.25s ease',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = '0 12px 32px rgba(0,0,0,0.12)'; }}
                    onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.06)'; }}
                    onClick={() => {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                      setCurrentData(alt);
                    }}
                  >
                    {/* Photo */}
                    <div style={{ position: 'relative', width: '100%', aspectRatio: '16/10', background: 'rgba(42,74,127,0.12)', overflow: 'hidden' }}>
                      {alt.photoUrl ? (
                        <img
                          src={alt.photoUrl}
                          alt={alt.place_name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.6s ease' }}
                          onMouseEnter={e => e.target.style.transform = 'scale(1.06)'}
                          onMouseLeave={e => e.target.style.transform = 'scale(1)'}
                          onError={e => {
                            e.target.onerror = null;
                            e.target.src = "https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?auto=format&fit=crop&w=400&q=80";
                          }}
                        />
                      ) : (
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.25 }}>
                          <MapPin size={22} color="var(--color-lumivi-primary)" />
                        </div>
                      )}
                      {/* Dark gradient on photo */}
                      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '50%', background: 'linear-gradient(to top, rgba(0,0,0,0.35), transparent)', pointerEvents: 'none' }} />
                    </div>

                    {/* Card body */}
                    <div style={{ padding: '14px 16px 16px' }}>
                      <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-lumivi-primary)', marginBottom: 5, lineHeight: 1.3 }}>
                        {alt.place_name}
                      </h4>
                      <p style={{ fontSize: '12px', color: 'var(--color-lumivi-secondary)', fontWeight: 300, lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {alt.short_suggestion}
                      </p>

                      {/* Mini map link */}
                      <a
                        href={altMapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 10, fontSize: '11px', color: 'var(--color-lumivi-copper, #c07b3c)', fontWeight: 600, textDecoration: 'none', letterSpacing: '0.05em' }}
                      >
                        <Navigation size={11} />
                        Ver en mapa
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Sticky Bottom CTA */}
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        padding: '24px 28px 32px',
        background: 'linear-gradient(to top, var(--color-lumivi-bg) 70%, transparent)',
        zIndex: 40,
      }}>
        <div style={{ maxWidth: '420px', margin: '0 auto' }}>
          <a
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12,
              width: '100%',
              background: 'var(--color-lumivi-primary, #0f234b)',
              color: 'white',
              padding: '18px 24px',
              borderRadius: '50px',
              fontWeight: 700,
              fontSize: '15px',
              letterSpacing: '0.04em',
              boxShadow: '0 12px 36px rgba(15,35,75,0.28)',
              textDecoration: 'none',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 18px 44px rgba(15,35,75,0.36)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 12px 36px rgba(15,35,75,0.28)'; }}
          >
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background 0.2s' }}>
              <Navigation size={17} />
            </div>
            Ir al lugar
          </a>
        </div>
      </div>

    </div>
  );
}
