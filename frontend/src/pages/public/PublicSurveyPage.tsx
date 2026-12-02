import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../../lib/api';
import { SurveyVersion } from '../../types/survey';
import { SurveyRunner } from '../../components/survey/SurveyRunner';
import { Compass, AlertTriangle, Loader2 } from 'lucide-react';
import { TerrainAtmosphere } from '../../components/background/TerrainAtmosphere';

export const PublicSurveyPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [version, setVersion] = useState<SurveyVersion | null>(null);
  const [surveyTitle, setSurveyTitle] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPublicSurvey = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const res = await api.get<SurveyVersion>(`/surveys/public/${slug}`);
        setVersion(res.data);
        if (res.data.survey_title) {
          setSurveyTitle(res.data.survey_title);
        } else {
          setSurveyTitle('Field Survey');
        }
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 404) {
          setError('This survey link does not exist or has been deactivated.');
        } else if (status === 410) {
          setError('This survey link has expired and is no longer accepting responses.');
        } else {
          setError('Unable to load this survey at this time. Please try again later.');
        }
      } finally {
        setIsLoading(false);
      }
    };

    if (slug) {
      fetchPublicSurvey();
    }
  }, [slug]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)] flex flex-col items-center justify-center p-4">
        <Loader2 className="w-8 h-8 text-[var(--color-accent-primary)] animate-spin mb-3" />
        <p className="text-[var(--color-text-secondary)] text-sm font-medium">
          Loading survey instrument...
        </p>
      </div>
    );
  }

  if (error || !version) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)] flex items-center justify-center p-4">
        <div className="terrain-card rounded-2xl p-8 max-w-md w-full text-center">
          <div className="w-12 h-12 bg-[var(--status-error-bg)] text-[var(--status-error)] border border-[var(--status-error-border)] rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[var(--color-text-primary)] mb-2">
            Survey Unavailable
          </h2>
          <p className="text-[var(--color-text-secondary)] text-sm">
            {error || 'Survey could not be found.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)] py-10 px-4 sm:px-6 lg:px-8 relative">
      <TerrainAtmosphere subtle />
      <div className="max-w-3xl mx-auto space-y-6 relative z-10">
        {/* Brand Header */}
        <div className="flex items-center space-x-3 mb-6">
          <div className="p-2.5 bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] rounded-xl text-[var(--color-accent-primary)]">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[var(--color-text-primary)] leading-tight">
              {surveyTitle}
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)] font-terrain-mono">
              TERRAIN Official Survey &bull; Version {version.version_number}
            </p>
          </div>
        </div>

        {/* Survey Runner */}
        <SurveyRunner version={version} previewMode={false} publicSlug={slug} />

        {/* Footer */}
        <div className="text-center pt-8 text-xs font-terrain-mono text-[var(--color-text-tertiary)]">
          Powered by TERRAIN &bull; Geospatial Survey Operations
        </div>
      </div>
    </div>
  );
};
