'use client';

import { useEffect, useState } from 'react';
import { Search, Filter, MoreVertical, Phone, Mail, Calendar, User } from 'lucide-react';
import api from '@/lib/api';
import { Contact, CRM_PHASES } from '@/types/crm';
import { PhaseBadge } from '@/components/crm/PhaseBadge';
import { RatingBadge } from '@/components/crm/RatingBadge';

function SimpleKanbanBoard({ contacts, phases, onPhaseChange }: any) {

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {phases.map((phase: any) => {
        const phaseContacts = contacts.filter((c: Contact) => c.crmPhase === phase.value);
        return (
          <div
            key={phase.value}
            className="flex-shrink-0 w-80 bg-panel border border-border rounded-lg p-4"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <PhaseBadge phase={phase.value} />
                <span className="text-sm text-text-secondary font-medium">
                  {phaseContacts.length}
                </span>
              </div>
            </div>
            <div className="space-y-3 max-h-[calc(100vh-300px)] overflow-y-auto">
              {phaseContacts.map((contact: Contact) => (
                <ContactKanbanCard
                  key={contact.id}
                  contact={contact}
                  onPhaseChange={onPhaseChange}
                  phases={phases}
                />
              ))}
              {phaseContacts.length === 0 && (
                <div className="text-center py-8 text-text-secondary text-sm">
                  Sin contactos
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ContactKanbanCard({ contact, onPhaseChange, phases }: { contact: Contact; onPhaseChange: any; phases: any[] }) {

  return (
    <div className="bg-background border border-border rounded-lg p-4 hover:shadow-md transition-all cursor-move">
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1">
          <h3 className="font-semibold text-text-primary text-sm mb-1">
            {contact.name} {contact.lastName || ''}
          </h3>
          <RatingBadge rating={contact.rating || ''} />
        </div>
        <div className="relative">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="p-1 hover:bg-border rounded"
          >
            <MoreVertical size={16} className="text-text-secondary" />
          </button>
        </div>
      </div>

      <div className="space-y-1 text-xs text-text-secondary mb-3">
        {contact.phone && (
          <div className="flex items-center gap-1">
            <Phone size={12} />
            <span className="truncate">{contact.phone}</span>
          </div>
        )}
        {contact.email && (
          <div className="flex items-center gap-1">
            <Mail size={12} />
            <span className="truncate">{contact.email}</span>
          </div>
        )}
        {contact.city && (
          <div className="flex items-center gap-1">
            <span>{contact.city}</span>
          </div>
        )}
        {contact.assignedAgent && (
          <div className="flex items-center gap-1">
            <User size={12} />
            <span>{contact.assignedAgent.name}</span>
          </div>
        )}
        {contact.nextContactDate && (
          <div className="flex items-center gap-1 text-orange-600">
            <Calendar size={12} />
            <span>{new Date(contact.nextContactDate).toLocaleDateString()}</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 pt-2 border-t border-border text-xs text-text-secondary">
        <span>{contact._count?.conversations || 0} chats</span>
        <span>{contact._count?.orders || 0} pedidos</span>
      </div>

      {/* Phase selector */}
      <div className="mt-3 pt-3 border-t border-border">
        <select
          value={contact.crmPhase || 'informacion'}
          onChange={(e) => onPhaseChange(contact.id, e.target.value)}
          className="w-full text-xs bg-background border border-border rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary"
        >
          {CRM_PHASES.map((phase) => (
            <option key={phase.value} value={phase.value}>
              {phase.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default function PipelinePage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAgent, setFilterAgent] = useState('');
  const [agents, setAgents] = useState<any[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [contactsResponse, agentsResponse] = await Promise.all([
        api.get('/contacts'),
        api.get('/agents'),
      ]);
      setContacts(contactsResponse.data || []);
      setAgents(agentsResponse.data || []);
    } catch (error) {
      console.error('Error loading pipeline data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePhaseChange = async (contactId: string, newPhase: string) => {
    try {
      await api.patch(`/crm/contacts/${contactId}/phase`, { crmPhase: newPhase });
      setContacts((prev) =>
        prev.map((c) => (c.id === contactId ? { ...c, crmPhase: newPhase } : c))
      );
    } catch (error: any) {
      console.error('Error updating phase:', error);
      alert(error.response?.data?.message || 'Error al actualizar la fase');
    }
  };

  const filteredContacts = contacts.filter((contact) => {
    const matchesSearch =
      contact.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      contact.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      contact.phone?.includes(searchTerm) ||
      contact.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesAgent = !filterAgent || contact.assignedAgentId === filterAgent;
    return matchesSearch && matchesAgent;
  });

  if (loading) {
    return (
      <div className="p-6 min-h-screen bg-background flex items-center justify-center">
        <div className="text-text-secondary">Cargando pipeline...</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 min-h-screen bg-background">
      <div className="max-w-full mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-text-primary mb-2">Pipeline CRM</h1>
          <p className="text-text-secondary">Gestiona contactos arrastrando entre fases</p>
        </div>

        {/* Filters */}
        <div className="mb-6 p-4 bg-panel border border-border rounded-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                <Search size={16} />
                Buscar
              </label>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Nombre, teléfono, email..."
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                <Filter size={16} />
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

        {/* Kanban Board */}
        <SimpleKanbanBoard
          contacts={filteredContacts}
          phases={CRM_PHASES}
          onPhaseChange={handlePhaseChange}
        />
      </div>
    </div>
  );
}

