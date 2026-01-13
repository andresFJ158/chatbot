'use client';

import { useEffect, useState } from 'react';
import { BarChart3, TrendingUp, Users, Target, Calendar, DollarSign } from 'lucide-react';
import api from '@/lib/api';
import { CrmStats, CRM_PHASES } from '@/types/crm';
import { PhaseBadge } from '@/components/crm/PhaseBadge';

export default function CrmReportsPage() {
  const [stats, setStats] = useState<CrmStats | null>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');

  useEffect(() => {
    loadData();
  }, [dateRange]);

  const loadData = async () => {
    try {
      const [statsResponse, contactsResponse] = await Promise.all([
        api.get('/crm/stats'),
        api.get('/contacts'),
      ]);
      setStats(statsResponse.data);
      setContacts(contactsResponse.data || []);
    } catch (error) {
      console.error('Error loading reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateMetrics = () => {
    if (!stats || !contacts.length) return null;

    const clients = stats.byPhase?.cliente || 0;
    const total = stats.total || 1;
    const conversionRate = ((clients / total) * 100).toFixed(1);
    
    const totalOrders = contacts.reduce((sum, c) => sum + (c._count?.orders || 0), 0);
    const avgOrdersPerClient = clients > 0 ? (totalOrders / clients).toFixed(1) : '0';

    return {
      conversionRate: parseFloat(conversionRate),
      totalOrders,
      avgOrdersPerClient: parseFloat(avgOrdersPerClient),
      clients,
    };
  };

  const metrics = calculateMetrics();

  if (loading) {
    return (
      <div className="p-6 min-h-screen bg-background flex items-center justify-center">
        <div className="text-text-secondary">Cargando reportes...</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 min-h-screen bg-background">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-text-primary mb-2">Reportes y Analytics</h1>
            <p className="text-text-secondary">Análisis detallado del pipeline CRM</p>
          </div>
          <div>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as any)}
              className="px-3 py-2 bg-panel border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="7d">Últimos 7 días</option>
              <option value="30d">Últimos 30 días</option>
              <option value="90d">Últimos 90 días</option>
              <option value="all">Todo el período</option>
            </select>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-panel border border-border rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Target className="w-5 h-5 text-blue-600" />
              </div>
            </div>
            <div className="text-2xl font-bold text-text-primary mb-1">
              {metrics?.conversionRate || 0}%
            </div>
            <div className="text-sm text-text-secondary">Tasa de Conversión</div>
            <div className="text-xs text-text-secondary mt-1">
              {metrics?.clients || 0} de {stats?.total || 0} contactos
            </div>
          </div>

          <div className="bg-panel border border-border rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-green-100 rounded-lg">
                <Users className="w-5 h-5 text-green-600" />
              </div>
            </div>
            <div className="text-2xl font-bold text-text-primary mb-1">
              {metrics?.clients || 0}
            </div>
            <div className="text-sm text-text-secondary">Clientes Totales</div>
          </div>

          <div className="bg-panel border border-border rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-purple-100 rounded-lg">
                <DollarSign className="w-5 h-5 text-purple-600" />
              </div>
            </div>
            <div className="text-2xl font-bold text-text-primary mb-1">
              {metrics?.totalOrders || 0}
            </div>
            <div className="text-sm text-text-secondary">Pedidos Totales</div>
          </div>

          <div className="bg-panel border border-border rounded-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-orange-100 rounded-lg">
                <TrendingUp className="w-5 h-5 text-orange-600" />
              </div>
            </div>
            <div className="text-2xl font-bold text-text-primary mb-1">
              {metrics?.avgOrdersPerClient || 0}
            </div>
            <div className="text-sm text-text-secondary">Pedidos por Cliente</div>
          </div>
        </div>

        {/* Pipeline Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-panel border border-border rounded-lg p-6">
            <h2 className="text-xl font-semibold text-text-primary mb-4">Distribución por Fases</h2>
            <div className="space-y-4">
              {CRM_PHASES.map((phase) => {
                const count = stats?.byPhase?.[phase.value] || 0;
                const percentage = stats?.total
                  ? ((count / stats.total) * 100).toFixed(1)
                  : '0';
                return (
                  <div key={phase.value}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <PhaseBadge phase={phase.value} />
                        <span className="text-sm text-text-secondary">{count} contactos</span>
                      </div>
                      <span className="text-sm font-semibold text-text-primary">{percentage}%</span>
                    </div>
                    <div className="w-full bg-background rounded-full h-3">
                      <div
                        className={`h-3 rounded-full transition-all ${phase.color}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-panel border border-border rounded-lg p-6">
            <h2 className="text-xl font-semibold text-text-primary mb-4">Resumen de Métricas</h2>
            <div className="space-y-4">
              <div className="p-4 bg-background rounded-lg">
                <div className="text-sm text-text-secondary mb-1">Total de Contactos</div>
                <div className="text-2xl font-bold text-text-primary">{stats?.total || 0}</div>
              </div>
              <div className="p-4 bg-background rounded-lg">
                <div className="text-sm text-text-secondary mb-1">Contactos para Recontacto</div>
                <div className="text-2xl font-bold text-orange-600">{stats?.forRecontact || 0}</div>
              </div>
              <div className="p-4 bg-background rounded-lg">
                <div className="text-sm text-text-secondary mb-1">Contactos en Cotización</div>
                <div className="text-2xl font-bold text-yellow-600">
                  {stats?.byPhase?.cotizado || 0}
                </div>
              </div>
              <div className="p-4 bg-background rounded-lg">
                <div className="text-sm text-text-secondary mb-1">Contactos Interesados</div>
                <div className="text-2xl font-bold text-blue-600">
                  {stats?.byPhase?.interesado || 0}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Rating Distribution */}
        {stats && stats.byRating && Object.keys(stats.byRating).length > 0 && (
          <div className="bg-panel border border-border rounded-lg p-6">
            <h2 className="text-xl font-semibold text-text-primary mb-4">Distribución por Rating</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Object.entries(stats.byRating).map(([rating, count]: [string, any]) => (
                <div key={rating} className="p-4 bg-background rounded-lg">
                  <div className="text-sm text-text-secondary mb-1 capitalize">{rating}</div>
                  <div className="text-2xl font-bold text-text-primary">{count}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

