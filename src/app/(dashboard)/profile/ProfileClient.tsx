'use client';

import { useState } from 'react';
import { useUser, SignInButton } from '@clerk/nextjs';
import { Save, Loader2, CheckCircle2, UserCircle } from 'lucide-react';
import Navigation from '@/components/Navigation';

export default function ProfileClient({ initialProfile, isFallback }: { initialProfile: any, isFallback?: boolean }) {
  const { isLoaded, isSignedIn } = useUser();
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  
  const [formData, setFormData] = useState({
    id: isFallback ? '' : (initialProfile?.id || ''),
    name: isFallback ? '' : (initialProfile?.name || ''),
    headline: isFallback ? '' : (initialProfile?.headline || ''),
    bio: isFallback ? '' : (initialProfile?.bio || ''),
    experienceYears: isFallback ? '' : (initialProfile?.experienceYears?.toString() || ''),
    targetHourlyRate: isFallback ? '' : (initialProfile?.targetHourlyRate?.toString() || ''),
    minProjectBudget: isFallback ? '' : (initialProfile?.minProjectBudget?.toString() || ''),
    primarySkills: isFallback ? '' : (Array.isArray(initialProfile?.primarySkills) ? initialProfile.primarySkills.join(', ') : (initialProfile?.primarySkills || '')),
    excludedTechnologies: isFallback ? '' : (Array.isArray(initialProfile?.excludedTechnologies) ? initialProfile.excludedTechnologies.join(', ') : (initialProfile?.excludedTechnologies || '')),
  });



  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSuccessMessage('');
    
    try {
      const payload = {
        ...formData,
        primarySkills: formData.primarySkills.split(',').map((s: string) => s.trim()).filter(Boolean),
        excludedTechnologies: formData.excludedTechnologies.split(',').map((s: string) => s.trim()).filter(Boolean),
        experienceYears: parseInt(formData.experienceYears, 10),
        targetHourlyRate: formData.targetHourlyRate ? parseFloat(formData.targetHourlyRate) : null,
        minProjectBudget: formData.minProjectBudget ? parseFloat(formData.minProjectBudget) : null,
      };

      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (data.success) {
        setSuccessMessage('Profile saved successfully!');
        if (data.profile?.id && !formData.id) {
          setFormData(prev => ({ ...prev, id: data.profile.id }));
        }
        setTimeout(() => setSuccessMessage(''), 5000);
      }
    } catch (err) {
      console.error('Failed to save profile', err);
    } finally {
      setSaving(false);
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  if (!isLoaded) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-warning" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
      <Navigation />
      <div className="flex-1 p-3 sm:p-6 lg:p-8 overflow-y-auto">
        <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
        
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
            <UserCircle className="w-8 h-8 text-warning" />
            My Profile
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Your skills, pay, and no-go jobs. Every check uses this profile.
          </p>
        </div>

        {isFallback && (
          <div className="bg-amber-100 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 p-4 rounded-xl flex items-start gap-3">
            <span className="text-xl">⚠️</span>
            <div>
              <h3 className="font-bold text-sm">Start your profile — the fields are empty.</h3>
              <p className="text-xs mt-1 opacity-90">
                No sample profile is saved as yours. Add your real skills and pay, then click <b>Save my answers</b>.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* SKILLS & CONSTRAINTS */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">1. Your main skills · 3. Jobs you never want</h2>
            <div className="grid grid-cols-1 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  1. Your main skills
                  <span className="text-xs font-normal text-slate-500">Separate with commas</span>
                </label>
                <textarea 
                  name="primarySkills" value={formData.primarySkills} onChange={handleChange} rows={2}
                  className="w-full px-4 py-2.5 rounded-xl border border-success/30 bg-emerald-50/50 dark:bg-success/5 text-slate-900 dark:text-white text-base sm:text-sm focus:ring-2 focus:ring-success/50 outline-none transition-all resize-none"
                  placeholder="e.g. React, Next.js, TypeScript, PostgreSQL, AI Integration..."
                />
                <p className="text-xs text-slate-500">The skills you do best. Example: React, TypeScript, Node.js.</p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  3. Jobs you never want
                  <span className="text-xs font-normal text-slate-500">Separate with commas</span>
                </label>
                <textarea 
                  name="excludedTechnologies" value={formData.excludedTechnologies} onChange={handleChange} rows={2}
                  className="w-full px-4 py-2.5 rounded-xl border border-danger/30 bg-rose-50/50 dark:bg-danger/5 text-slate-900 dark:text-white text-base sm:text-sm focus:ring-2 focus:ring-danger/50 outline-none transition-all resize-none"
                  placeholder="e.g. PHP, WordPress, Magento, Web3..."
                />
                <p className="text-xs text-slate-500">If a job needs these, OmniBid will say Skip.</p>
              </div>
            </div>
          </div>

          {/* ECONOMICS & EXPERIENCE */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">2. Your pay</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Years of work</label>
                <input 
                  type="number" name="experienceYears" value={formData.experienceYears} onChange={handleChange} min="0"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-base sm:text-sm focus:ring-2 focus:ring-warning/50 outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Pay per hour you want ($)</label>
                <input 
                  type="number" name="targetHourlyRate" value={formData.targetHourlyRate} onChange={handleChange} min="0"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-base sm:text-sm focus:ring-2 focus:ring-warning/50 outline-none transition-all"
                  placeholder="e.g. 85"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Lowest pay you accept for one job ($)</label>
                <input 
                  type="number" name="minProjectBudget" value={formData.minProjectBudget} onChange={handleChange} min="0"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-base sm:text-sm focus:ring-2 focus:ring-warning/50 outline-none transition-all"
                  placeholder="e.g. 1000 for one job (not per hour)"
                />
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              OmniBid uses these numbers to check if pay is fair for you. A job below your lowest pay will be Skip.
            </p>
          </div>

          {/* PERSONAL INFO */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">More about you (optional)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Your name</label>
                <input 
                  type="text" name="name" value={formData.name} onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-base sm:text-sm focus:ring-2 focus:ring-warning/50 outline-none transition-all"
                  placeholder="e.g. Jane Doe"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Job title</label>
                <input 
                  type="text" name="headline" value={formData.headline} onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-base sm:text-sm focus:ring-2 focus:ring-warning/50 outline-none transition-all"
                  placeholder="e.g. Senior Full-Stack Engineer"
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">About you</label>
                <textarea 
                  name="bio" value={formData.bio} onChange={handleChange} rows={3}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-base sm:text-sm focus:ring-2 focus:ring-warning/50 outline-none transition-all resize-none"
                  placeholder="A short overview of your background and goals..."
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4">
            <div className="text-sm text-success font-medium flex items-center gap-2">
              {successMessage && (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  {successMessage}
                </>
              )}
            </div>
            {isSignedIn ? (
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto min-h-[44px] justify-center px-6 py-3 rounded-xl btn-main font-bold transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                Save my answers
              </button>
            ) : (
              <SignInButton mode="modal" fallbackRedirectUrl="/profile">
                <button
                  type="button"
                  className="w-full sm:w-auto min-h-[44px] justify-center px-6 py-3 rounded-xl bg-slate-800 dark:bg-slate-100 hover:bg-slate-700 dark:hover:bg-white text-white dark:text-slate-900 font-bold transition-all flex items-center gap-2"
                >
                  Sign in to Save
                </button>
              </SignInButton>
            )}
          </div>
        </form>

      </div>
    </div>
    </div>
  );
}
