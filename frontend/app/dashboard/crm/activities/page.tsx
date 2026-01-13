'use client';

import { useEffect, useState } from 'react';
import { Activity, MessageSquare, ShoppingCart, User, Calendar, TrendingUp } from 'lucide-react';
import api from '@/lib/api';
import { format, formatDistanceToNow } from 'date-fns';
import { Contact } from '@/types/crm';
import { PhaseBadge } from '@/components/crm/PhaseBadge';

interface ActivityItem {
  id: string;
  type: 'phase_change' | 'conversation' | 'order' | 'assignment';
  contact: Contact;
  description: string;
  timestamp: string;
  agent?: { name: string };
}

export default function CrmActivitiesPage() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>('all');
  const [selectedContact, setSelectedContact] = useState<string>('');

  useEffect(() => {
    loadActivities();
  }, []);

  const loadActivities = async () => {
    try {
      // Load recent contacts and build activity timeline
      const contactsResponse = await api.get('/contacts');
      const contacts = contactsResponse.data || [];

      // Build activity items from contacts
      const activityItems: ActivityItem[] = contacts
        .slice(0, 50) // Limit to recent 50
        .flatMap((contact: Contact) => {
          const items: ActivityItem[] = [];
          
          if (contact.updatedAt) {
            items.push({
              id: `${contact.id}-updated`,
              type: 'phase_change',
              contact,
              description: `Fase actualizada a ${contact.crmPhase || 'información'}`,
              timestamp: contact.updatedAt,
            });
          }

          if (contact._count?.conversations > 0) {
            items.push({
              id: `${contact.id}-conversations`,
              type: 'conversation',
              contact,
              description: `${contact._count.conversations} conversaciones`,
              timestamp: contact.lastInteraction || contact.updatedAt,
            });
          }

          if (contact._count?.orders > 0) {
            items.push({
              id: `${contact.id}-orders`,
              type: 'order',
              contact,
              description: `${contact._count.orders} pedidos realizados`,
              timestamp: contact.updatedAt,
            });
          }

          if (contact.assignedAgent) {
            items.push({
              id: `${contact.id}-assignment`,
              type: 'assignment',
              contact,
              description: `Asignado a ${contact.assignedAgent.name}`,
              timestamp: contact.updatedAt,
              agent: contact.assignedAgent,
            });
          }

          return items;
        })
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 100);

      setActivities(activityItems);
    } catch (error) {
      console.error('Error loading activities:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredActivities = activities.filter((activity) => {
    const matchesType = filterType === 'all' || activity.type === filterType;
    const matchesContact = !selectedContact || activity.contact.id === selectedContact;
    return matchesType && matchesContact;
  });

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'phase_change':
        return <TrendingUp className="w-5 h-5 text-blue-600" />;
      case 'conversation':
        return <MessageSquare className="w-5 h-5 text-green-600" />;
      case 'order':
        return <ShoppingCart className="w-5 h-5 text-purple-600" />;
      case 'assignment':
        return <User className="w-5 h-5 text-orange-600" />;
      default:
        return <Activity className="w-5 h-5 text-gray-600" />;
    }
  };

  if (loading) {
    return (
      <div className="p-6 min-h-screen bg-background flex items-center justify-center">
        <div className="text-text-secondary">Cargando actividades...</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 min-h-screen bg-background">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-text-primary mb-2">Actividades</h1>
          <p className="text-text-secondary">Timeline de interacciones y cambios</p>
        </div>

        {/* Filters */}
        <div className="mb-6 p-4 bg-panel border border-border rounded-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Tipo de actividad</label>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="all">Todas las actividades</option>
                <option value="phase_change">Cambios de fase</option>
                <option value="conversation">Conversaciones</option>
                <option value="order">Pedidos</option>
                <option value="assignment">Asignaciones</option>
              </select>
            </div>
          </div>
        </div>

        {/* Timeline */}
        <div className="space-y-4">
          {filteredActivities.map((activity, index) => {
            const date = new Date(activity.timestamp);
            const isFirstOfDay =
              index === 0 ||
              format(new Date(filteredActivities[index - 1].timestamp), 'yyyy-MM-dd') !==
                format(date, 'yyyy-MM-dd');

            return (
              <div key={activity.id}>
                {isFirstOfDay && (
                  <div className="flex items-center gap-4 mb-4">
                    <div className="flex-1 border-t border-border"></div>
                    <div className="text-sm font-semibold text-text-secondary">
                      {format(date, 'dd MMMM yyyy')}
                    </div>
                    <div className="flex-1 border-t border-border"></div>
                  </div>
                )}
                <div className="bg-panel border border-border rounded-lg p-4 hover:shadow-md transition-shadow">
                  <div className="flex items-start gap-4">
                    <div className="mt-1">{getActivityIcon(activity.type)}</div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-text-primary">
                          {activity.contact.name} {activity.contact.lastName || ''}
                        </h3>
                        <PhaseBadge phase={activity.contact.crmPhase || 'informacion'} />
                      </div>
                      <p className="text-sm text-text-secondary mb-2">{activity.description}</p>
                      <div className="flex items-center gap-4 text-xs text-text-secondary">
                        <div className="flex items-center gap-1">
                          <Calendar size={12} />
                          <span>{formatDistanceToNow(date, { addSuffix: true })}</span>
                        </div>
                        {activity.agent && (
                          <div className="flex items-center gap-1">
                            <User size={12} />
                            <span>{activity.agent.name}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          {filteredActivities.length === 0 && (
            <div className="text-center py-12 bg-panel border border-border rounded-lg text-text-secondary">
              No hay actividades para mostrar
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

