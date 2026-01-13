'use client';

import { useEffect, useState } from 'react';
import { TrendingUp, Users, Clock, Target, ArrowUpRight, ArrowDownRight, Activity } from 'lucide-react';
import api from '@/lib/api';
import { CrmStats, CRM_PHASES } from '@/types/crm';
import { PhaseBadge } from '@/components/crm/PhaseBadge';
import Link from 'next/link';

export default function CrmDashboardPage() {
  const [stats, setStats] = useState<CrmStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [recentContacts, setRecentContacts] = useState<any[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsResponse, contactsResponse] = await Promise.all([
        api.get('/crm/stats'),
        api.get('/contacts'),
      ]);
      setStats(statsResponse.data);
      // Get most recently updated contacts
      const allContacts = contactsResponse.data || [];
      const sortedContacts = allContacts.sort(
        (a: any, b: any) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      setRecentContacts(sortedContacts.slice(0, 10));
    } catch (error) {
      console.error('Error loading CRM data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 min-h-screen bg-background flex items-center justify-center">
        <div className="text-text-secondary">Cargando...</div>
      </div>
    );
  }

  const calculateConversionRate = () => {
    if (!stats) return 0;
    const clients = stats.byPhase?.cliente || 0;
    const total = stats.total || 1;
    return ((clients / total) * 100).toFixed(1);
  };

  const getPhasePercentage = (phase: string) => {
    if (!stats) return 0;
    const count = stats.byPhase?.[phase] || 0;
    const total = stats.total || 1;
    return ((count / total) * 100).toFixed(1);
  };

  return (
    <div className="p-4 md:p-6 min-h-screen bg-background">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-text-primary mb-2">Dashboard CRM</h1>
          <p className="text-text-secondary">Vista general de tu pipeline y métricas de ventas</p>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-panel border border-border rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Users className="w-5 h-5 text-blue-600" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-green-500" />
            </div>
            <div className="text-2xl font-bold text-text-primary mb-1">{stats?.total || 0}</div>
            <div className="text-sm text-text-secondary">Total Contactos</div>
          </div>

          <div className="bg-panel border border-border rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-green-100 rounded-lg">
                <Target className="w-5 h-5 text-green-600" />
              </div>
              <span className="text-sm font-semibold text-green-600">{calculateConversionRate()}%</span>
            </div>
            <div className="text-2xl font-bold text-text-primary mb-1">{stats?.byPhase?.cliente || 0}</div>
            <div className="text-sm text-text-secondary">Clientes</div>
          </div>

          <div className="bg-panel border border-border rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-orange-100 rounded-lg">
                <Clock className="w-5 h-5 text-orange-600" />
              </div>
              {stats && stats.forRecontact > 0 && (
                <span className="px-2 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-semibold">
                  {stats.forRecontact}
                </span>
              )}
            </div>
            <div className="text-2xl font-bold text-text-primary mb-1">{stats?.forRecontact || 0}</div>
            <div className="text-sm text-text-secondary">Para Recontacto</div>
          </div>

          <div className="bg-panel border border-border rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-purple-100 rounded-lg">
                <TrendingUp className="w-5 h-5 text-purple-600" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-green-500" />
            </div>
            <div className="text-2xl font-bold text-text-primary mb-1">
              {stats?.byPhase?.cotizado || 0}
            </div>
            <div className="text-sm text-text-secondary">En Cotización</div>
          </div>
        </div>

        {/* Pipeline Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="lg:col-span-2 bg-panel border border-border rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-text-primary">Pipeline por Fases</h2>
              <Link
                href="/dashboard/crm/pipeline"
                className="text-sm text-primary hover:underline flex items-center gap-1"
              >
                Ver Pipeline <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="space-y-4">
              {CRM_PHASES.map((phase) => {
                const count = stats?.byPhase?.[phase.value] || 0;
                const percentage = getPhasePercentage(phase.value);
                return (
                  <div key={phase.value}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <PhaseBadge phase={phase.value} />
                        <span className="text-sm text-text-secondary">{count} contactos</span>
                      </div>
                      <span className="text-sm font-semibold text-text-primary">{percentage}%</span>
                    </div>
                    <div className="w-full bg-background rounded-full h-2">
                      <div
                        className={`h-2 rounded-full transition-all ${phase.color}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-panel border border-border rounded-lg p-6">
            <h2 className="text-xl font-semibold text-text-primary mb-4">Acciones Rápidas</h2>
            <div className="space-y-2">
              <Link
                href="/dashboard/crm/pipeline"
                className="block w-full text-left px-4 py-3 bg-background hover:bg-border rounded-lg transition-colors"
              >
                <div className="font-medium text-text-primary">Ver Pipeline</div>
                <div className="text-sm text-text-secondary">Kanban board de fases</div>
              </Link>
              <Link
                href="/dashboard/crm/contacts"
                className="block w-full text-left px-4 py-3 bg-background hover:bg-border rounded-lg transition-colors"
              >
                <div className="font-medium text-text-primary">Gestionar Contactos</div>
                <div className="text-sm text-text-secondary">Lista completa de contactos</div>
              </Link>
              <Link
                href="/dashboard/crm/tasks"
                className="block w-full text-left px-4 py-3 bg-background hover:bg-border rounded-lg transition-colors"
              >
                <div className="font-medium text-text-primary">Tareas y Recordatorios</div>
                <div className="text-sm text-text-secondary">Recontactos programados</div>
              </Link>
              <Link
                href="/dashboard/crm/reports"
                className="block w-full text-left px-4 py-3 bg-background hover:bg-border rounded-lg transition-colors"
              >
                <div className="font-medium text-text-primary">Reportes y Analytics</div>
                <div className="text-sm text-text-secondary">Métricas detalladas</div>
              </Link>
            </div>
          </div>
        </div>

        {/* Recent Contacts */}
        <div className="bg-panel border border-border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-text-primary">Contactos Recientes</h2>
            <Link
              href="/dashboard/crm/contacts"
              className="text-sm text-primary hover:underline flex items-center gap-1"
            >
              Ver todos <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentContacts.slice(0, 6).map((contact) => (
              <div
                key={contact.id}
                className="p-4 bg-background border border-border rounded-lg hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h3 className="font-medium text-text-primary">
                      {contact.name} {contact.lastName || ''}
                    </h3>
                    <p className="text-sm text-text-secondary">{contact.phone}</p>
                  </div>
                  <PhaseBadge phase={contact.crmPhase || 'informacion'} />
                </div>
                <div className="flex items-center gap-4 text-xs text-text-secondary mt-2">
                  <span>{contact._count?.conversations || 0} conversaciones</span>
                  <span>{contact._count?.orders || 0} pedidos</span>
                </div>
              </div>
            ))}
          </div>
          {recentContacts.length === 0 && (
            <div className="text-center py-8 text-text-secondary">No hay contactos recientes</div>
          )}
        </div>
      </div>
    </div>
  );
}

