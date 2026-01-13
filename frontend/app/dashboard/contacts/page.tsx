'use client';

import { useEffect, useState } from 'react';
import { Plus, Edit, Trash2, User, Search, MapPin, Mail, Phone, Calendar, TrendingUp, Filter, X } from 'lucide-react';
import api from '@/lib/api';

interface Contact {
  id: string;
  phone: string;
  name: string;
  lastName?: string;
  email?: string;
  city?: string;
  tags: string[];
  crmPhase?: string;
  rating?: string;
  assignedAgent?: {
    id: string;
    name: string;
    email: string;
  };
  lastInteraction?: string;
  nextContactDate?: string;
  createdAt: string;
  updatedAt: string;
  _count: {
    conversations: number;
    orders: number;
  };
}

interface Agent {
  id: string;
  name: string;
  email: string;
}

const CRM_PHASES = [
  { value: 'informacion', label: 'Información', color: 'bg-gray-100 text-gray-700' },
  { value: 'interesado', label: 'Interesado', color: 'bg-blue-100 text-blue-700' },
  { value: 'cotizado', label: 'Cotizado', color: 'bg-yellow-100 text-yellow-700' },
  { value: 'cliente', label: 'Cliente', color: 'bg-green-100 text-green-700' },
  { value: 'seguimiento', label: 'Seguimiento', color: 'bg-purple-100 text-purple-700' },
  { value: 'inactivo', label: 'Inactivo', color: 'bg-red-100 text-red-700' },
];

const RATINGS = [
  { value: 'frio', label: 'Frío', color: 'bg-blue-100 text-blue-700' },
  { value: 'tibio', label: 'Tibio', color: 'bg-yellow-100 text-yellow-700' },
  { value: 'caliente', label: 'Caliente', color: 'bg-red-100 text-red-700' },
];

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [formData, setFormData] = useState({
    phone: '',
    name: '',
    lastName: '',
    email: '',
    city: '',
    initialMessage: '',
  });
  const [crmData, setCrmData] = useState({
    crmPhase: 'informacion',
    rating: '',
    assignedAgentId: '',
    nextContactDate: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [filterPhase, setFilterPhase] = useState('');
  const [filterRating, setFilterRating] = useState('');
  const [stats, setStats] = useState<any>(null);
  const [crmStats, setCrmStats] = useState<any>(null);

  useEffect(() => {
    loadContacts();
    loadCities();
    loadStats();
    loadCrmStats();
    loadAgents();
  }, [filterCity, filterPhase, filterRating, searchTerm]);

  const loadContacts = async () => {
    try {
      const params = new URLSearchParams();
      if (filterCity) params.append('city', filterCity);
      if (searchTerm) params.append('search', searchTerm);

      const response = await api.get(`/contacts?${params.toString()}`);
      let contactsData = response.data;

      // Filtrar por fase y rating en el frontend (o puedes hacerlo en el backend)
      if (filterPhase) {
        contactsData = contactsData.filter((c: Contact) => c.crmPhase === filterPhase);
      }
      if (filterRating) {
        contactsData = contactsData.filter((c: Contact) => c.rating === filterRating);
      }

      setContacts(contactsData);
    } catch (error) {
      console.error('Error loading contacts:', error);
    }
  };

  const loadCities = async () => {
    try {
      const response = await api.get('/contacts/cities');
      setCities(response.data);
    } catch (error) {
      console.error('Error loading cities:', error);
    }
  };

  const loadAgents = async () => {
    try {
      const response = await api.get('/agents');
      setAgents(response.data);
    } catch (error) {
      console.error('Error loading agents:', error);
    }
  };

  const loadStats = async () => {
    try {
      const response = await api.get('/contacts/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const loadCrmStats = async () => {
    try {
      const response = await api.get('/crm/stats');
      setCrmStats(response.data);
    } catch (error) {
      console.error('Error loading CRM stats:', error);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await api.post('/contacts', {
        ...formData,
        lastName: formData.lastName || undefined,
        email: formData.email || undefined,
        city: formData.city || undefined,
        initialMessage: formData.initialMessage || undefined,
      });
      await loadContacts();
      await loadStats();
      await loadCrmStats();
      setShowForm(false);
      setFormData({ phone: '', name: '', lastName: '', email: '', city: '', initialMessage: '' });
    } catch (error: any) {
      setError(error.response?.data?.message || 'Error al crear el contacto');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact) return;

    setLoading(true);
    setError('');

    try {
      await api.patch(`/contacts/${editingContact.id}`, {
        phone: formData.phone || undefined,
        name: formData.name || undefined,
        lastName: formData.lastName || undefined,
        email: formData.email || undefined,
        city: formData.city || undefined,
      });
      await loadContacts();
      await loadStats();
      await loadCrmStats();
      setShowForm(false);
      setEditingContact(null);
      setFormData({ phone: '', name: '', lastName: '', email: '', city: '', initialMessage: '' });
    } catch (error: any) {
      setError(error.response?.data?.message || 'Error al actualizar el contacto');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateCrmPhase = async (contactId: string, phaseData: any) => {
    try {
      await api.patch(`/crm/contacts/${contactId}/phase`, phaseData);
      await loadContacts();
      await loadCrmStats();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Error al actualizar la fase CRM');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Estás seguro de que deseas eliminar este contacto?')) {
      return;
    }

    try {
      await api.delete(`/contacts/${id}`);
      await loadContacts();
      await loadStats();
      await loadCrmStats();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Error al eliminar el contacto');
    }
  };

  const handleEdit = (contact: Contact) => {
    setEditingContact(contact);
    setFormData({
      phone: contact.phone,
      name: contact.name,
      lastName: contact.lastName || '',
      email: contact.email || '',
      city: contact.city || '',
      initialMessage: '',
    });
    setCrmData({
      crmPhase: contact.crmPhase || 'informacion',
      rating: contact.rating || '',
      assignedAgentId: contact.assignedAgent?.id || '',
      nextContactDate: contact.nextContactDate ? new Date(contact.nextContactDate).toISOString().split('T')[0] : '',
    });
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingContact(null);
    setFormData({ phone: '', name: '', lastName: '', email: '', city: '', initialMessage: '' });
    setCrmData({ crmPhase: 'informacion', rating: '', assignedAgentId: '', nextContactDate: '' });
    setError('');
  };

  const contactsForRecontact = contacts.filter(c => {
    if (!c.nextContactDate) return false;
    const nextDate = new Date(c.nextContactDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return nextDate <= today && c.crmPhase !== 'inactivo';
  });

  return (
    <div className="p-4 md:p-6 min-h-screen bg-background">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-text-primary mb-2">Contactos CRM</h1>
            <p className="text-text-secondary">Gestiona el ciclo de vida de tus contactos</p>
          </div>
          <button
            onClick={() => {
              setEditingContact(null);
              setFormData({ phone: '', name: '', lastName: '', email: '', city: '', initialMessage: '' });
              setCrmData({ crmPhase: 'informacion', rating: '', assignedAgentId: '', nextContactDate: '' });
              setError('');
              setShowForm(!showForm);
            }}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 flex items-center gap-2 transition-colors font-medium"
          >
            <Plus size={20} />
            <span>Nuevo Contacto</span>
          </button>
        </div>

        {/* CRM Stats */}
        {crmStats && (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-6">
            <div className="p-4 bg-panel border border-border rounded-lg">
              <div className="text-sm text-text-secondary mb-1">Total</div>
              <div className="text-2xl font-bold">{crmStats.total}</div>
            </div>
            {Object.entries(crmStats.byPhase || {}).map(([phase, count]: [string, any]) => {
              const phaseInfo = CRM_PHASES.find(p => p.value === phase);
              return (
                <div key={phase} className="p-4 bg-panel border border-border rounded-lg">
                  <div className="text-sm text-text-secondary mb-1">{phaseInfo?.label || phase}</div>
                  <div className="text-2xl font-bold">{count}</div>
                </div>
              );
            })}
            <div className="p-4 bg-panel border border-border rounded-lg">
              <div className="text-sm text-text-secondary mb-1">Para Recontacto</div>
              <div className="text-2xl font-bold text-orange-600">{crmStats.forRecontact || 0}</div>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="mb-6 p-4 bg-panel border border-border rounded-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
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
                <MapPin size={16} />
                Ciudad
              </label>
              <select
                value={filterCity}
                onChange={(e) => setFilterCity(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Todas</option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                <TrendingUp size={16} />
                Fase CRM
              </label>
              <select
                value={filterPhase}
                onChange={(e) => setFilterPhase(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Todas las fases</option>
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
          </div>
          {(filterCity || filterPhase || filterRating || searchTerm) && (
            <div className="mt-4 flex items-center gap-2 flex-wrap">
              <span className="text-sm text-text-secondary">Filtros activos:</span>
              {filterCity && (
                <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-sm flex items-center gap-1">
                  Ciudad: {filterCity}
                  <button onClick={() => setFilterCity('')}><X size={14} /></button>
                </span>
              )}
              {filterPhase && (
                <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-sm flex items-center gap-1">
                  Fase: {CRM_PHASES.find(p => p.value === filterPhase)?.label}
                  <button onClick={() => setFilterPhase('')}><X size={14} /></button>
                </span>
              )}
              {filterRating && (
                <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-sm flex items-center gap-1">
                  Rating: {RATINGS.find(r => r.value === filterRating)?.label}
                  <button onClick={() => setFilterRating('')}><X size={14} /></button>
                </span>
              )}
              {searchTerm && (
                <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-sm flex items-center gap-1">
                  Búsqueda: {searchTerm}
                  <button onClick={() => setSearchTerm('')}><X size={14} /></button>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Contact Form */}
        {showForm && (
          <div className="mb-6 p-6 bg-panel border border-border rounded-lg">
            <h2 className="text-xl font-semibold mb-4">
              {editingContact ? 'Editar Contacto' : 'Crear Contacto'}
            </h2>
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
                {error}
              </div>
            )}
            <form onSubmit={editingContact ? handleUpdate : handleCreate} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Nombre *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Apellido</label>
                  <input
                    type="text"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Número de Celular *</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Ciudad</label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    list="cities-list"
                  />
                  <datalist id="cities-list">
                    {cities.map((city) => (
                      <option key={city} value={city} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              {/* CRM Fields - Solo al editar */}
              {editingContact && (
                <div className="border-t border-border pt-6">
                  <h3 className="text-lg font-semibold mb-4">Gestión CRM</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Fase CRM</label>
                      <select
                        value={crmData.crmPhase}
                        onChange={(e) => setCrmData({ ...crmData, crmPhase: e.target.value })}
                        className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                      >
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
                        value={crmData.rating}
                        onChange={(e) => setCrmData({ ...crmData, rating: e.target.value })}
                        className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        <option value="">Sin rating</option>
                        {RATINGS.map((rating) => (
                          <option key={rating.value} value={rating.value}>
                            {rating.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Agente Asignado</label>
                      <select
                        value={crmData.assignedAgentId}
                        onChange={(e) => setCrmData({ ...crmData, assignedAgentId: e.target.value })}
                        className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        <option value="">Sin asignar</option>
                        {agents.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Próxima Fecha de Recontacto</label>
                      <input
                        type="date"
                        value={crmData.nextContactDate}
                        onChange={(e) => setCrmData({ ...crmData, nextContactDate: e.target.value })}
                        className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUpdateCrmPhase(editingContact.id, crmData)}
                    className="mt-4 px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition-colors"
                  >
                    Actualizar Fase CRM
                  </button>
                </div>
              )}

              {!editingContact && (
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Mensaje Inicial (Opcional)
                  </label>
                  <textarea
                    value={formData.initialMessage}
                    onChange={(e) => setFormData({ ...formData, initialMessage: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary resize-y"
                    rows={3}
                    placeholder="Si proporcionas un mensaje, se iniciará una conversación y se enviará este mensaje al contacto..."
                  />
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors font-medium"
                >
                  {loading ? (editingContact ? 'Actualizando...' : 'Creando...') : (editingContact ? 'Actualizar' : 'Crear')}
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-6 py-2 bg-background border border-border rounded-lg hover:bg-background/80 transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Contacts List */}
        {contacts.length === 0 ? (
          <div className="text-center py-12 text-text-secondary">
            <User size={48} className="mx-auto mb-4 opacity-50" />
            <p>No hay contactos. Crea tu primer contacto para comenzar.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {contacts.map((contact) => {
              const phaseInfo = CRM_PHASES.find(p => p.value === contact.crmPhase);
              const ratingInfo = RATINGS.find(r => r.value === contact.rating);
              const needsRecontact = contact.nextContactDate && new Date(contact.nextContactDate) <= new Date();

              return (
                <div
                  key={contact.id}
                  className={`p-4 bg-panel border rounded-lg transition-all ${
                    needsRecontact ? 'border-orange-500 bg-orange-50' : 'border-border hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-lg">
                          {contact.name} {contact.lastName || ''}
                        </h3>
                        {needsRecontact && (
                          <span className="px-2 py-1 bg-orange-500 text-white text-xs font-medium rounded">
                            Recontactar
                          </span>
                        )}
                      </div>
                      <div className="space-y-1 text-sm text-text-secondary mb-3">
                        <div className="flex items-center gap-2">
                          <Phone size={14} />
                          <span>{contact.phone}</span>
                        </div>
                        {contact.email && (
                          <div className="flex items-center gap-2">
                            <Mail size={14} />
                            <span>{contact.email}</span>
                          </div>
                        )}
                        {contact.city && (
                          <div className="flex items-center gap-2">
                            <MapPin size={14} />
                            <span>{contact.city}</span>
                          </div>
                        )}
                      </div>

                      {/* CRM Info */}
                      <div className="flex flex-wrap gap-2 mb-3">
                        {phaseInfo && (
                          <span className={`px-2 py-1 rounded text-xs font-medium ${phaseInfo.color}`}>
                            {phaseInfo.label}
                          </span>
                        )}
                        {ratingInfo && (
                          <span className={`px-2 py-1 rounded text-xs font-medium ${ratingInfo.color}`}>
                            {ratingInfo.label}
                          </span>
                        )}
                      </div>

                      {contact.assignedAgent && (
                        <p className="text-xs text-text-secondary mb-2">
                          Agente: {contact.assignedAgent.name}
                        </p>
                      )}

                      {contact.nextContactDate && (
                        <div className="flex items-center gap-2 text-xs text-text-secondary">
                          <Calendar size={14} />
                          <span>
                            Recontacto: {new Date(contact.nextContactDate).toLocaleDateString('es-ES')}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEdit(contact)}
                        className="p-2 text-text-secondary hover:text-primary hover:bg-background rounded-lg transition-colors"
                        title="Editar"
                      >
                        <Edit size={18} />
                      </button>
                      <button
                        onClick={() => handleDelete(contact.id)}
                        className="p-2 text-text-secondary hover:text-red-600 hover:bg-background rounded-lg transition-colors"
                        title="Eliminar"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-text-secondary pt-3 border-t border-border">
                    <span>{contact._count.conversations} conversaciones</span>
                    <span>{contact._count.orders} pedidos</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
