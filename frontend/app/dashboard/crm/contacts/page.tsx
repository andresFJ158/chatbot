'use client';

import { useEffect, useState } from 'react';
import { Search, Filter, Plus, Grid, List, Edit, Trash2, Phone, Mail, MapPin, Calendar, User, Eye } from 'lucide-react';
import api from '@/lib/api';
import { Contact, Agent, CRM_PHASES, RATINGS } from '@/types/crm';
import { ContactCard } from '@/components/crm/ContactCard';
import { PhaseBadge } from '@/components/crm/PhaseBadge';
import { RatingBadge } from '@/components/crm/RatingBadge';
import Link from 'next/link';

export default function CrmContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [filterPhase, setFilterPhase] = useState('');
  const [filterRating, setFilterRating] = useState('');
  const [filterAgent, setFilterAgent] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);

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
      
      // Extract unique cities
      const uniqueCities = Array.from(
        new Set(
          (contactsResponse.data || [])
            .map((c: Contact) => c.city)
            .filter((city): city is string => !!city)
        )
      );
      setCities(uniqueCities);
    } catch (error) {
      console.error('Error loading contacts:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredContacts = contacts.filter((contact) => {
    const matchesSearch =
      !searchTerm ||
      contact.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      contact.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      contact.phone?.includes(searchTerm) ||
      contact.email?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesCity = !filterCity || contact.city === filterCity;
    const matchesPhase = !filterPhase || contact.crmPhase === filterPhase;
    const matchesRating = !filterRating || contact.rating === filterRating;
    const matchesAgent = !filterAgent || contact.assignedAgentId === filterAgent;

    return matchesSearch && matchesCity && matchesPhase && matchesRating && matchesAgent;
  });

  if (loading) {
    return (
      <div className="p-6 min-h-screen bg-background flex items-center justify-center">
        <div className="text-text-secondary">Cargando contactos...</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 min-h-screen bg-background">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-text-primary mb-2">Contactos</h1>
            <p className="text-text-secondary">Gestiona y organiza tus contactos CRM</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg border ${
                viewMode === 'grid'
                  ? 'bg-primary text-white border-primary'
                  : 'bg-panel border-border hover:bg-background'
              }`}
            >
              <Grid size={20} />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg border ${
                viewMode === 'list'
                  ? 'bg-primary text-white border-primary'
                  : 'bg-panel border-border hover:bg-background'
              }`}
            >
              <List size={20} />
            </button>
            <Link
              href="/dashboard/contacts"
              className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 flex items-center gap-2 transition-colors font-medium"
            >
              <Plus size={20} />
              <span>Nuevo Contacto</span>
            </Link>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-6 p-4 bg-panel border border-border rounded-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2">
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
                Fase
              </label>
              <select
                value={filterPhase}
                onChange={(e) => setFilterPhase(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Todas</option>
                {CRM_PHASES.map((phase) => (
                  <option key={phase.value} value={phase.value}>
                    {phase.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Rating</label>
              <select
                value={filterRating}
                onChange={(e) => setFilterRating(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Todos</option>
                {RATINGS.map((rating) => (
                  <option key={rating.value} value={rating.value}>
                    {rating.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Agente</label>
              <select
                value={filterAgent}
                onChange={(e) => setFilterAgent(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Todos</option>
                {agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Stats Bar */}
        <div className="mb-6 flex items-center gap-4 text-sm text-text-secondary">
          <span className="font-medium">
            {filteredContacts.length} de {contacts.length} contactos
          </span>
          {(filterCity || filterPhase || filterRating || filterAgent || searchTerm) && (
            <button
              onClick={() => {
                setFilterCity('');
                setFilterPhase('');
                setFilterRating('');
                setFilterAgent('');
                setSearchTerm('');
              }}
              className="text-primary hover:underline"
            >
              Limpiar filtros
            </button>
          )}
        </div>

        {/* Contacts List/Grid */}
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredContacts.map((contact) => (
              <ContactCard
                key={contact.id}
                contact={contact}
                onClick={() => setSelectedContact(contact)}
              />
            ))}
          </div>
        ) : (
          <div className="bg-panel border border-border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-background border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Contacto</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Fase</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Rating</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Agente</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Actividad</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredContacts.map((contact) => (
                  <tr key={contact.id} className="hover:bg-background transition-colors">
                    <td className="px-4 py-3">
                      <div>
                        <div className="font-medium text-text-primary">
                          {contact.name} {contact.lastName || ''}
                        </div>
                        <div className="text-sm text-text-secondary space-y-1 mt-1">
                          {contact.phone && (
                            <div className="flex items-center gap-1">
                              <Phone size={12} />
                              <span>{contact.phone}</span>
                            </div>
                          )}
                          {contact.email && (
                            <div className="flex items-center gap-1">
                              <Mail size={12} />
                              <span>{contact.email}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <PhaseBadge phase={contact.crmPhase || 'informacion'} />
                    </td>
                    <td className="px-4 py-3">
                      {contact.rating ? <RatingBadge rating={contact.rating} /> : <span className="text-text-secondary text-sm">-</span>}
                    </td>
                    <td className="px-4 py-3">
                      {contact.assignedAgent ? (
                        <span className="text-sm text-text-primary">{contact.assignedAgent.name}</span>
                      ) : (
                        <span className="text-sm text-text-secondary">Sin asignar</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-secondary">
                      <div>{contact._count?.conversations || 0} conversaciones</div>
                      <div>{contact._count?.orders || 0} pedidos</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/dashboard/contacts?edit=${contact.id}`}
                          className="p-1 hover:bg-border rounded"
                          title="Editar"
                        >
                          <Edit size={16} className="text-text-secondary" />
                        </Link>
                        <Link
                          href={`/dashboard/crm/pipeline?contact=${contact.id}`}
                          className="p-1 hover:bg-border rounded"
                          title="Ver en Pipeline"
                        >
                          <Eye size={16} className="text-text-secondary" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredContacts.length === 0 && (
              <div className="text-center py-12 text-text-secondary">
                No se encontraron contactos con los filtros seleccionados
              </div>
            )}
          </div>
        )}

        {filteredContacts.length === 0 && viewMode === 'grid' && (
          <div className="text-center py-12 bg-panel border border-border rounded-lg text-text-secondary">
            No se encontraron contactos con los filtros seleccionados
          </div>
        )}
      </div>
    </div>
  );
}

