import { useMemo } from 'react';
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  Heart,
  Mail,
  MapPin,
  Maximize2,
  Phone,
  Ruler,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { ErrorState } from '@/components/common/ErrorState';
import { EnquiryForm } from '@/components/marketplace/EnquiryForm';
import { PropertyGallery } from '@/components/marketplace/PropertyGallery';
import { PropertyLocationMap } from '@/components/marketplace/PropertyLocationMap';
import { PropertyStatusIndicator } from '@/components/marketplace/PropertyStatusIndicator';
import { SimilarPropertiesSection } from '@/components/marketplace/SimilarPropertiesSection';
import { VisitRequestForm } from '@/components/marketplace/VisitRequestForm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  FURNISHING_LABELS,
  LISTING_PURPOSE_LABELS,
  PROPERTY_CATEGORY_LABELS,
} from '@/constants/marketplace';
import { useNotifications } from '@/hooks/useNotifications';
import { MOCK_PROPERTIES } from '@/mock/mockProperties';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { toggleFavouriteProperty } from '@/store/slices/marketplaceSlice';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/format';
import {
  formatPropertyArea,
  formatPropertyPrice,
  getPublicApprovedAgents,
  getPublicApprovedCompanies,
  getPublicApprovedProperties,
  getSimilarProperties,
} from '@/utils/marketplace';

export function PropertyDetailsPage() {
  const { propertyId } = useParams<{ propertyId: string }>();
  const dispatch = useAppDispatch();
  const { notify } = useNotifications();

  const property = useMemo(() => {
    const approved = getPublicApprovedProperties(MOCK_PROPERTIES);
    return approved.find((item) => item.id === propertyId || item.slug === propertyId) ?? null;
  }, [propertyId]);

  const isFavourite = useAppSelector((state) =>
    property ? state.marketplace.favouritePropertyIds.includes(property.id) : false
  );

  const associatedCompany = useMemo(() => {
    if (!property?.companyId) return null;
    return getPublicApprovedCompanies().find((c) => c.id === property.companyId) ?? null;
  }, [property]);

  const associatedAgent = useMemo(() => {
    if (!property?.agentId) return null;
    return getPublicApprovedAgents().find((a) => a.id === property.agentId) ?? null;
  }, [property]);

  const similarProperties = useMemo(
    () => (property ? getSimilarProperties(property, MOCK_PROPERTIES, 3) : []),
    [property]
  );

  if (!property) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorState
          title="Property listing not found"
          description="The requested property does not exist, has been removed, or is not publicly approved."
          action={
            <Button asChild>
              <Link to={ROUTE_PATHS.MARKETPLACE}>
                <ArrowLeft className="h-4 w-4" />
                Back to Marketplace
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  const handleToggleFavourite = () => {
    dispatch(toggleFavouriteProperty(property.id));
    notify(
      isFavourite ? 'Removed from Favourites' : 'Saved to Favourites',
      isFavourite
        ? `${property.title} removed from your saved properties.`
        : `${property.title} added to your saved properties.`,
      isFavourite ? 'info' : 'success'
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Nav & Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs
          items={[
            { label: 'Home', path: ROUTE_PATHS.HOME },
            { label: 'Marketplace', path: ROUTE_PATHS.MARKETPLACE },
            { label: property.title },
          ]}
        />
        <Button asChild variant="outline" size="sm">
          <Link to={ROUTE_PATHS.MARKETPLACE}>
            <ArrowLeft className="h-4 w-4" />
            Back to Marketplace
          </Link>
        </Button>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Gallery, Specs, Description, Amenities, Map */}
        <div className="space-y-6 lg:col-span-8">
          <PropertyGallery images={property.images} title={property.title} />

          {/* Header Summary */}
          <Card>
            <CardContent className="space-y-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="default">{LISTING_PURPOSE_LABELS[property.purpose]}</Badge>
                    <Badge variant="outline">{PROPERTY_CATEGORY_LABELS[property.category]}</Badge>
                    <PropertyStatusIndicator status={property.availabilityStatus} />
                  </div>
                  <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
                    {property.title}
                  </h1>
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4 text-secondary" />
                    {property.address}
                  </p>
                </div>

                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <p className="font-display text-2xl font-extrabold text-primary tabular-nums sm:text-3xl">
                    {formatPropertyPrice(property)}
                  </p>
                  <Button
                    type="button"
                    variant={isFavourite ? 'destructive' : 'outline'}
                    size="sm"
                    onClick={handleToggleFavourite}
                  >
                    <Heart className={cn('h-4 w-4', isFavourite && 'fill-current')} />
                    {isFavourite ? 'Saved in Favourites' : 'Save to Favourites'}
                  </Button>
                </div>
              </div>

              <Separator />

              {/* Category-Relevant Key Facts */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-lg bg-muted/60 p-3">
                  <p className="text-xs text-muted-foreground">Total Area</p>
                  <p className="mt-1 flex items-center gap-1.5 font-semibold text-foreground tabular-nums">
                    <Maximize2 className="h-4 w-4 text-primary" />
                    {formatPropertyArea(property)}
                  </p>
                </div>

                {property.dimensions && (
                  <div className="rounded-lg bg-muted/60 p-3">
                    <p className="text-xs text-muted-foreground">Dimensions</p>
                    <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Ruler className="h-4 w-4 text-primary" />
                      {property.dimensions}
                    </p>
                  </div>
                )}

                {typeof property.bedrooms === 'number' && (
                  <div className="rounded-lg bg-muted/60 p-3">
                    <p className="text-xs text-muted-foreground">Bedrooms</p>
                    <p className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
                      <BedDouble className="h-4 w-4 text-primary" />
                      {property.bedrooms}
                    </p>
                  </div>
                )}

                {typeof property.bathrooms === 'number' && (
                  <div className="rounded-lg bg-muted/60 p-3">
                    <p className="text-xs text-muted-foreground">Bathrooms</p>
                    <p className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
                      <Bath className="h-4 w-4 text-primary" />
                      {property.bathrooms}
                    </p>
                  </div>
                )}

                {property.furnishingStatus !== 'not_applicable' && (
                  <div className="rounded-lg bg-muted/60 p-3">
                    <p className="text-xs text-muted-foreground">Furnishing</p>
                    <p className="mt-1 text-sm font-semibold text-foreground">
                      {FURNISHING_LABELS[property.furnishingStatus]}
                    </p>
                  </div>
                )}

                <div className="rounded-lg bg-muted/60 p-3">
                  <p className="text-xs text-muted-foreground">Listed Date</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <Calendar className="h-4 w-4 text-primary" />
                    {formatDate(property.listingDate)}
                  </p>
                </div>
              </div>

              <div>
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Property Overview
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {property.description}
                </p>
              </div>

              {property.amenities.length > 0 && (
                <div>
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    Features & Amenities
                  </h2>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {property.amenities.map((amenity) => (
                      <div
                        key={amenity}
                        className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                        <span>{amenity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Interactive Location Map */}
          <Card>
            <CardHeader>
              <CardTitle>Property Location</CardTitle>
            </CardHeader>
            <CardContent>
              <PropertyLocationMap
                title={property.title}
                address={property.address}
                location={property.location}
                coordinates={property.coordinates}
              />
            </CardContent>
          </Card>
        </div>

        {/* Right: Listed By Source Card + Enquiry / Visit Request Tabs */}
        <div className="space-y-6 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle>Listed By</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  {property.listedBy.type === 'company' ? (
                    <Building2 className="h-5 w-5" />
                  ) : (
                    <User className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate font-display text-base font-semibold text-foreground">
                      {property.listedBy.name}
                    </p>
                    {property.listedBy.verified && (
                      <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">{property.listedBy.roleLabel}</p>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-muted-foreground">
                <p className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-primary" />
                  <span>{property.listedBy.email}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  <span>{property.listedBy.phone}</span>
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {associatedCompany && (
                  <Button asChild size="sm" variant="outline" className="flex-1">
                    <Link to={ROUTE_PATHS.companyProfile(associatedCompany.id)}>
                      Company Profile
                    </Link>
                  </Button>
                )}
                {associatedAgent && (
                  <Button asChild size="sm" variant="outline" className="flex-1">
                    <Link to={ROUTE_PATHS.agentProfile(associatedAgent.id)}>Agent Profile</Link>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="sticky top-20">
            <CardContent className="p-5">
              <Tabs defaultValue="enquiry">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="enquiry">Send Enquiry</TabsTrigger>
                  <TabsTrigger value="visit">Request Visit</TabsTrigger>
                </TabsList>

                <TabsContent value="enquiry">
                  <EnquiryForm
                    interactionType="property_enquiry"
                    targetId={property.id}
                    targetName={property.title}
                    sourceLabel={`${property.listedBy.name} (${property.listedBy.roleLabel})`}
                    defaultMessage={`Hello, I am interested in "${property.title}" (${property.location}). Please share availability and next steps.`}
                  />
                </TabsContent>

                <TabsContent value="visit">
                  <VisitRequestForm
                    propertyId={property.id}
                    propertyTitle={property.title}
                    sourceLabel={property.listedBy.name}
                  />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Similar Properties */}
      <SimilarPropertiesSection properties={similarProperties} />
    </div>
  );
}
