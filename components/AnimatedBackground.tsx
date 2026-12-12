'use client';
import { useTheme } from '@/context/ThemeContext';

export function AnimatedBackground() {
  const { isDark } = useTheme();

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {/* Central radial glow */}
      <div
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[700px] rounded-full transition-opacity duration-1000 ${
          isDark ? 'opacity-20 bg-indigo-900' : 'opacity-10 bg-indigo-200'
        } animate-glow-pulse`}
      />

      {/* Floating gradient orbs */}
      <div
        className={`absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full blur-[140px] transition-opacity duration-1000 ${
          isDark ? 'opacity-30 bg-indigo-600' : 'opacity-20 bg-indigo-300'
        } animate-orb-1`}
      />
      <div
        className={`absolute top-1/4 -right-48 w-[550px] h-[550px] rounded-full blur-[150px] transition-opacity duration-1000 ${
          isDark ? 'opacity-25 bg-purple-600' : 'opacity-15 bg-purple-300'
        } animate-orb-2`}
      />
      <div
        className={`absolute bottom-0 left-1/5 w-[500px] h-[500px] rounded-full blur-[140px] transition-opacity duration-1000 ${
          isDark ? 'opacity-20 bg-cyan-500' : 'opacity-15 bg-cyan-300'
        } animate-orb-3`}
      />
      <div
        className={`absolute top-2/3 right-1/4 w-[450px] h-[450px] rounded-full blur-[130px] transition-opacity duration-1000 ${
          isDark ? 'opacity-20 bg-emerald-500' : 'opacity-15 bg-emerald-300'
        } animate-orb-4`}
      />
      <div
        className={`absolute top-1/5 left-2/3 w-[400px] h-[400px] rounded-full blur-[120px] transition-opacity duration-1000 ${
          isDark ? 'opacity-15 bg-rose-500' : 'opacity-10 bg-rose-300'
        } animate-orb-5`}
      />
      <div
        className={`absolute bottom-1/4 -left-32 w-[380px] h-[380px] rounded-full blur-[120px] transition-opacity duration-1000 ${
          isDark ? 'opacity-15 bg-orange-500' : 'opacity-10 bg-orange-300'
        } animate-orb-6`}
      />
      <div
        className={`absolute top-1/2 -right-24 w-[350px] h-[350px] rounded-full blur-[110px] transition-opacity duration-1000 ${
          isDark ? 'opacity-15 bg-blue-500' : 'opacity-10 bg-blue-300'
        } animate-orb-7`}
      />
      <div
        className={`absolute bottom-0 right-1/3 w-[320px] h-[320px] rounded-full blur-[100px] transition-opacity duration-1000 ${
          isDark ? 'opacity-15 bg-fuchsia-500' : 'opacity-10 bg-fuchsia-300'
        } animate-orb-8`}
      />

      {/* Subtle grid pattern overlay */}
      <div
        className={`absolute inset-0 transition-opacity duration-1000 ${
          isDark ? 'opacity-[0.04]' : 'opacity-[0.03]'
        } animate-grid-drift`}
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.5) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
        }}
      />
    </div>
  );
}