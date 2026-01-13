import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BranchesService } from '../branches/branches.service';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  maxUpdatedAt: Date | null; // Max updatedAt from the data
}

@Injectable()
export class BotCacheService {
  private readonly logger = new Logger(BotCacheService.name);
  
  // Cache TTL in milliseconds (default: 2 minutes)
  private readonly CACHE_TTL_MS = 2 * 60 * 1000;
  
  // Cache entries
  private productsCache: CacheEntry<any[]> | null = null;
  private branchesCache: CacheEntry<any[]> | null = null;

  constructor(
    private prisma: PrismaService,
    private branchesService: BranchesService,
  ) {}

  /**
   * Get cached products or load from database
   * Invalidates cache if TTL expired or if any product's updatedAt is newer than cached maxUpdatedAt
   */
  async getProducts(forceRefresh = false): Promise<any[]> {
    const cacheKey = 'products';
    
    // Check if cache is valid
    if (!forceRefresh && this.productsCache) {
      const now = Date.now();
      const age = now - this.productsCache.timestamp;
      
      if (age < this.CACHE_TTL_MS) {
        // Cache is still valid, but check if data was updated
        try {
          const maxUpdatedAtInDb = await this.prisma.product.findFirst({
            select: { updatedAt: true },
            orderBy: { updatedAt: 'desc' },
          });
          
          if (maxUpdatedAtInDb && this.productsCache.maxUpdatedAt) {
            if (maxUpdatedAtInDb.updatedAt <= this.productsCache.maxUpdatedAt) {
              // No updates, return cached data
              this.logger.debug(`[getProducts] Using cached data (age: ${Math.round(age / 1000)}s)`);
              return this.productsCache.data;
            } else {
              // Data was updated, invalidate cache
              this.logger.debug(`[getProducts] Cache invalidated: data updated (maxUpdatedAt changed)`);
              this.productsCache = null;
            }
          } else {
            // Return cached data if we can't check
            this.logger.debug(`[getProducts] Using cached data (age: ${Math.round(age / 1000)}s, couldn't verify updates)`);
            return this.productsCache.data;
          }
        } catch (error) {
          // If check fails, use cached data
          this.logger.warn(`[getProducts] Error checking for updates, using cached data: ${error.message}`);
          return this.productsCache.data;
        }
      } else {
        // TTL expired
        this.logger.debug(`[getProducts] Cache expired (age: ${Math.round(age / 1000)}s)`);
        this.productsCache = null;
      }
    }

    // Load from database
    this.logger.debug(`[getProducts] Loading from database...`);
    const products = await this.prisma.product.findMany({
      include: {
        category: {
          include: {
            parent: {
              include: {
                parent: {
                  include: {
                    parent: {
                      include: {
                        parent: {
                          select: {
                            id: true,
                            name: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    // Calculate max updatedAt
    const maxUpdatedAt = products.length > 0
      ? products.reduce((max, p) => (p.updatedAt > max ? p.updatedAt : max), products[0].updatedAt)
      : null;

    // Update cache
    this.productsCache = {
      data: products,
      timestamp: Date.now(),
      maxUpdatedAt: maxUpdatedAt ? new Date(maxUpdatedAt) : null,
    };

    this.logger.debug(`[getProducts] Loaded ${products.length} products, cached`);
    return products;
  }

  /**
   * Get cached branches or load from database
   * Invalidates cache if TTL expired or if any branch's updatedAt is newer than cached maxUpdatedAt
   */
  async getBranches(activeOnly = true, forceRefresh = false): Promise<any[]> {
    const cacheKey = 'branches';
    
    // Check if cache is valid
    if (!forceRefresh && this.branchesCache) {
      const now = Date.now();
      const age = now - this.branchesCache.timestamp;
      
      if (age < this.CACHE_TTL_MS) {
        // Cache is still valid, but check if data was updated
        try {
          const maxUpdatedAtInDb = await this.prisma.branch.findFirst({
            where: activeOnly ? { isActive: true } : undefined,
            select: { updatedAt: true },
            orderBy: { updatedAt: 'desc' },
          });
          
          if (maxUpdatedAtInDb && this.branchesCache.maxUpdatedAt) {
            if (maxUpdatedAtInDb.updatedAt <= this.branchesCache.maxUpdatedAt) {
              // No updates, return cached data (filter by activeOnly if needed)
              const filtered = activeOnly 
                ? this.branchesCache.data.filter(b => b.isActive)
                : this.branchesCache.data;
              this.logger.debug(`[getBranches] Using cached data (age: ${Math.round(age / 1000)}s, filtered: ${filtered.length})`);
              return filtered;
            } else {
              // Data was updated, invalidate cache
              this.logger.debug(`[getBranches] Cache invalidated: data updated (maxUpdatedAt changed)`);
              this.branchesCache = null;
            }
          } else {
            // Return cached data if we can't check
            const filtered = activeOnly 
              ? this.branchesCache.data.filter(b => b.isActive)
              : this.branchesCache.data;
            this.logger.debug(`[getBranches] Using cached data (age: ${Math.round(age / 1000)}s, couldn't verify updates, filtered: ${filtered.length})`);
            return filtered;
          }
        } catch (error) {
          // If check fails, use cached data
          const filtered = activeOnly 
            ? this.branchesCache.data.filter(b => b.isActive)
            : this.branchesCache.data;
          this.logger.warn(`[getBranches] Error checking for updates, using cached data: ${error.message}`);
          return filtered;
        }
      } else {
        // TTL expired
        this.logger.debug(`[getBranches] Cache expired (age: ${Math.round(age / 1000)}s)`);
        this.branchesCache = null;
      }
    }

    // Load from database
    this.logger.debug(`[getBranches] Loading from database (activeOnly: ${activeOnly})...`);
    const branches = await this.branchesService.findAll(activeOnly);

    // Calculate max updatedAt
    const maxUpdatedAt = branches.length > 0
      ? branches.reduce((max, b) => (b.updatedAt > max ? b.updatedAt : max), branches[0].updatedAt)
      : null;

    // Update cache (always cache all branches, filter when retrieving)
    this.branchesCache = {
      data: branches,
      timestamp: Date.now(),
      maxUpdatedAt: maxUpdatedAt ? new Date(maxUpdatedAt) : null,
    };

    this.logger.debug(`[getBranches] Loaded ${branches.length} branches, cached`);
    return branches;
  }

  /**
   * Search products by name (case-insensitive partial match)
   * Uses cache if available, otherwise loads from database
   */
  async searchProducts(searchTerm: string, limit = 20): Promise<any[]> {
    const allProducts = await this.getProducts();
    
    if (!searchTerm || searchTerm.trim() === '') {
      return allProducts.slice(0, limit);
    }

    const term = searchTerm.toLowerCase().trim();
    const matches = allProducts.filter(p => 
      p.name.toLowerCase().includes(term) ||
      (p.description && p.description.toLowerCase().includes(term))
    );

    return matches.slice(0, limit);
  }

  /**
   * Search branches by name (case-insensitive partial match)
   * Uses cache if available, otherwise loads from database
   */
  async searchBranches(searchTerm: string, activeOnly = true, limit = 10): Promise<any[]> {
    const allBranches = await this.getBranches(activeOnly);
    
    if (!searchTerm || searchTerm.trim() === '') {
      return allBranches.slice(0, limit);
    }

    const term = searchTerm.toLowerCase().trim();
    const matches = allBranches.filter(b => 
      b.name.toLowerCase().includes(term) ||
      (b.address && b.address.toLowerCase().includes(term))
    );

    return matches.slice(0, limit);
  }

  /**
   * Invalidate products cache
   */
  invalidateProductsCache(): void {
    this.logger.debug(`[invalidateProductsCache] Invalidating products cache`);
    this.productsCache = null;
  }

  /**
   * Invalidate branches cache
   */
  invalidateBranchesCache(): void {
    this.logger.debug(`[invalidateBranchesCache] Invalidating branches cache`);
    this.branchesCache = null;
  }

  /**
   * Invalidate all caches
   */
  invalidateAllCaches(): void {
    this.logger.debug(`[invalidateAllCaches] Invalidating all caches`);
    this.productsCache = null;
    this.branchesCache = null;
  }
}

