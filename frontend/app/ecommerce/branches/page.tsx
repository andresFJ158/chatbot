'use client';

import { useState, useEffect } from 'react';
import { MapPin, Phone, Clock, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';

interface Branch {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  phone?: string;
  openingHours?: string;
  description?: string;
  isActive: boolean;
}

export default function BranchesPage() {
  const router = useRouter();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    loadBranches();
    getUserLocation();
  }, []);

  const loadBranches = async () => {
    try {
      const response = await api.get('/branches?isActive=true');
      setBranches(response.data);
    } catch (error) {
      console.error('Error loading branches:', error);
    } finally {
      setLoading(false);
    }
  };

  const getUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => {
          console.error('Error getting location:', error);
        }
      );
    }
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Radio de la Tierra en km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const branchesWithDistance = branches.map(branch => {
    if (userLocation) {
      const distance = calculateDistance(
        userLocation.lat,
        userLocation.lng,
        branch.latitude,
        branch.longitude
      );
      return { ...branch, distance };
    }
    return { ...branch, distance: null };
  }).sort((a, b) => {
    if (a.distance === null) return 1;
    if (b.distance === null) return -1;
    return a.distance - b.distance;
  });

  const openMaps = (branch: Branch) => {
    const url = `https://www.google.com/maps/search/?api=1&query=${branch.latitude},${branch.longitude}`;
    window.open(url, '_blank');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-blue-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <button
          onClick={() => router.back()}
          className="mb-6 flex items-center gap-2 text-gray-700 hover:text-pink-600 transition-colors"
        >
          <ArrowLeft size={20} />
          <span>Volver</span>
        </button>

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Nuestras Sucursales</h1>
          <p className="text-gray-600">Encuentra la sucursal más cercana a ti</p>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-pink-500"></div>
            <p className="mt-4 text-gray-600">Cargando sucursales...</p>
          </div>
        ) : branchesWithDistance.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-600">No hay sucursales disponibles</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {branchesWithDistance.map(branch => (
              <div
                key={branch.id}
                className="bg-white rounded-lg shadow-sm overflow-hidden hover:shadow-md transition-shadow"
              >
                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <h3 className="text-xl font-semibold text-gray-800">{branch.name}</h3>
                    {branch.distance !== null && (
                      <span className="text-sm text-pink-600 font-medium">
                        {branch.distance.toFixed(1)} km
                      </span>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-start gap-2 text-gray-600">
                      <MapPin size={20} className="text-pink-500 flex-shrink-0 mt-0.5" />
                      <span className="text-sm">{branch.address}</span>
                    </div>

                    {branch.phone && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <Phone size={18} className="text-pink-500" />
                        <a
                          href={`tel:${branch.phone}`}
                          className="text-sm hover:text-pink-600 transition-colors"
                        >
                          {branch.phone}
                        </a>
                      </div>
                    )}

                    {branch.openingHours && (
                      <div className="flex items-start gap-2 text-gray-600">
                        <Clock size={18} className="text-pink-500 flex-shrink-0 mt-0.5" />
                        <div className="text-sm whitespace-pre-line">{branch.openingHours}</div>
                      </div>
                    )}

                    {branch.description && (
                      <p className="text-sm text-gray-600 mt-3">{branch.description}</p>
                    )}
                  </div>

                  <button
                    onClick={() => openMaps(branch)}
                    className="mt-4 w-full py-2 bg-pink-500 text-white rounded-lg hover:bg-pink-600 transition-colors text-sm font-medium"
                  >
                    Ver en Mapa
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Map Container */}
        {branches.length > 0 && (
          <div className="mt-8 bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="h-96 w-full">
              <iframe
                width="100%"
                height="100%"
                frameBorder="0"
                style={{ border: 0 }}
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${Math.min(...branches.map(b => b.longitude)) - 0.1},${Math.min(...branches.map(b => b.latitude)) - 0.1},${Math.max(...branches.map(b => b.longitude)) + 0.1},${Math.max(...branches.map(b => b.latitude)) + 0.1}&layer=mapnik&marker=${branches[0].latitude},${branches[0].longitude}`}
                allowFullScreen
              ></iframe>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

