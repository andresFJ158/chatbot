'use client';

import { useEffect, useState } from 'react';
import { Calendar, Clock, User, Phone, CheckCircle2, Circle, AlertCircle, Filter } from 'lucide-react';
import api from '@/lib/api';
import { Contact, Agent } from '@/types/crm';
import { ContactCard } from '@/components/crm/ContactCard';
import { format, formatDistanceToNow, isPast, isToday, isTomorrow } from 'date-fns';

export default function CrmTasksPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDate, setFilterDate] = useState<'all' | 'overdue' | 'today' | 'tomorrow' | 'upcoming'>('all');
  const [filterAgent, setFilterAgent] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [recontactResponse, agentsResponse] = await Promise.all([
        api.get('/crm/contacts/for-recontact'),
        api.get('/agents'),
      ]);
      setContacts(recontactResponse.data || []);
      setAgents(agentsResponse.data || []);
    } catch (error) {
      console.error('Error loading tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTaskStatus = (contact: Contact) => {
    if (!contact.nextContactDate) return 'no-date';
    const date = new Date(contact.nextContactDate);
    if (isPast(date) && !isToday(date)) return 'overdue';
    if (isToday(date)) return 'today';
    if (isTomorrow(date)) return 'tomorrow';
    return 'upcoming';
  };

  const filteredContacts = contacts.filter((contact) => {
    const status = getTaskStatus(contact);
    const matchesDate =
      filterDate === 'all' ||
      (filterDate === 'overdue' && status === 'overdue') ||
      (filterDate === 'today' && status === 'today') ||
      (filterDate === 'tomorrow' && status === 'tomorrow') ||
      (filterDate === 'upcoming' && status === 'upcoming');
    const matchesAgent = !filterAgent || contact.assignedAgentId === filterAgent;
    return matchesDate && matchesAgent;
  });

  const overdueCount = contacts.filter((c) => getTaskStatus(c) === 'overdue').length;
  const todayCount = contacts.filter((c) => getTaskStatus(c) === 'today').length;
  const tomorrowCount = contacts.filter((c) => getTaskStatus(c) === 'tomorrow').length;

  if (loading) {
    return (
      <div className="p-6 min-h-screen bg-background flex items-center justify-center">
        <div className="text-text-secondary">Cargando tareas...</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 min-h-screen bg-background">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-text-primary mb-2">Tareas y Recordatorios</h1>
          <p className="text-text-secondary">Gestiona los recontactos programados</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-panel border border-border rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <span className="text-sm text-text-secondary">Vencidos</span>
            </div>
            <div className="text-2xl font-bold text-red-600">{overdueCount}</div>
          </div>
          <div className="bg-panel border border-border rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-5 h-5 text-orange-600" />
              <span className="text-sm text-text-secondary">Hoy</span>
            </div>
            <div className="text-2xl font-bold text-orange-600">{todayCount}</div>
          </div>
          <div className="bg-panel border border-border rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              <span className="text-sm text-text-secondary">Mañana</span>
            </div>
            <div className="text-2xl font-bold text-blue-600">{tomorrowCount}</div>
          </div>
          <div className="bg-panel border border-border rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
              <span className="text-sm text-text-secondary">Próximos</span>
            </div>
            <div className="text-2xl font-bold text-text-primary">
              {contacts.length - overdueCount - todayCount - tomorrowCount}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-6 p-4 bg-panel border border-border rounded-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                <Filter size={16} />
                Filtro por fecha
              </label>
              <select
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value as any)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="all">Todas las tareas</option>
                <option value="overdue">Vencidas</option>
                <option value="today">Hoy</option>
                <option value="tomorrow">Mañana</option>
                <option value="upcoming">Próximas</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                <User size={16} />
                Agente
              </label>
              <select
                value={filterAgent}
                onChange={(e) => setFilterAgent(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Todos los agentes</option>
                {agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Tasks List */}
        <div className="space-y-4">
          {filteredContacts.map((contact) => {
            const status = getTaskStatus(contact);
            const date = contact.nextContactDate ? new Date(contact.nextContactDate) : null;
            
            return (
              <div
                key={contact.id}
                className={`bg-panel border rounded-lg p-4 ${
                  status === 'overdue'
                    ? 'border-red-300 bg-red-50'
                    : status === 'today'
                    ? 'border-orange-300 bg-orange-50'
                    : 'border-border'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      {status === 'overdue' && <AlertCircle className="w-5 h-5 text-red-600" />}
                      {status === 'today' && <Clock className="w-5 h-5 text-orange-600" />}
                      {status === 'tomorrow' && <Calendar className="w-5 h-5 text-blue-600" />}
                      <div>
                        <h3 className="font-semibold text-text-primary">
                          {contact.name} {contact.lastName || ''}
                        </h3>
                        <p className="text-sm text-text-secondary">{contact.phone}</p>
                      </div>
                    </div>
                    {date && (
                      <div className="flex items-center gap-2 text-sm mb-2">
                        <Calendar size={14} />
                        <span className="font-medium">
                          {format(date, 'dd/MM/yyyy')} - {formatDistanceToNow(date, { addSuffix: true })}
                        </span>
                      </div>
                    )}
                    {contact.assignedAgent && (
                      <div className="flex items-center gap-2 text-sm text-text-secondary">
                        <User size={14} />
                        <span>Asignado a: {contact.assignedAgent.name}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        // Open contact details or chat
                        window.location.href = `/dashboard?contact=${contact.id}`;
                      }}
                      className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 text-sm font-medium"
                    >
                      Recontactar
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {filteredContacts.length === 0 && (
            <div className="text-center py-12 bg-panel border border-border rounded-lg text-text-secondary">
              No hay tareas con los filtros seleccionados
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

