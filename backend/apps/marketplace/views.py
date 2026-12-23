import math

from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import filters, generics, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import RecordScope, UserCategory
from apps.accounts.permissions import (
    HasDivisionPermission,
    IsActiveAccount,
    get_effective_division_permission,
)
from apps.marketplace.models import (
    ActivityType,
    ApprovalStatus,
    FeaturedListingPromotion,
    ListingStatus,
    PromotionStatus,
    PropertyActivityLog,
    PropertyCategory,
    PropertyDocument,
    PropertyEnquiry,
    PropertyFavourite,
    PropertyImage,
    PropertyListing,
    PropertyVisitRequest,
    VerificationStatus,
)
from apps.marketplace.serializers import (
    FeaturedListingPromotionSerializer,
    ListingApprovalHistorySerializer,
    ListingReviewActionSerializer,
    ListingVerifyActionSerializer,
    PropertyCategorySerializer,
    PropertyDocumentSerializer,
    PropertyEnquirySerializer,
    PropertyFavouriteSerializer,
    PropertyImageSerializer,
    PropertyListingSerializer,
    PropertyVisitRequestSerializer,
    PublicPropertyListingSerializer,
)
from apps.marketplace.services import (
    create_property_enquiry,
    create_visit_request,
    record_property_view,
    review_listing,
    update_visit_request,
    verify_listing,
)


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = (
        math.sin(dphi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    )
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


# ---------------------------------------------------------------------------
# 2.1 Property Categories
# ---------------------------------------------------------------------------


class PropertyCategoryListCreateView(generics.ListCreateAPIView):
    queryset = PropertyCategory.objects.all()
    serializer_class = PropertyCategorySerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "slug", "category_group"]
    ordering_fields = ["name", "category_group", "created_at"]

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        self.required_division = "01"
        self.required_subsection = "01.2"
        return [HasDivisionPermission()]

    def get_queryset(self):
        qs = PropertyCategory.objects.all()
        group = self.request.query_params.get("category_group")
        if group:
            qs = qs.filter(category_group=group)
        if not self.request.user.is_authenticated:
            qs = qs.filter(is_active=True)
        return qs


class PropertyCategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = PropertyCategory.objects.all()
    serializer_class = PropertyCategorySerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        self.required_division = "01"
        self.required_subsection = "01.2"
        return [HasDivisionPermission()]


# ---------------------------------------------------------------------------
# 2.2 & 2.7 Property Listings & Public Search/Discovery
# ---------------------------------------------------------------------------


class PropertyListingListCreateView(generics.ListCreateAPIView):
    serializer_class = PropertyListingSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["title", "description", "location", "city", "district", "reference_number", "subtype"]
    ordering_fields = ["price", "created_at", "published_at", "built_up_area", "land_area"]

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        self.required_division = "01"
        self.required_subsection = "01.1"
        return [HasDivisionPermission()]

    def get_serializer_class(self):
        if self.request.method == "GET" and self.request.query_params.get("scope") != "manage":
            return PublicPropertyListingSerializer
        return PropertyListingSerializer

    def _public_queryset(self):
        return (
            PropertyListing.objects.select_related("category")
            .prefetch_related("images")
            .filter(
                verification_status=VerificationStatus.VERIFIED,
                approval_status=ApprovalStatus.APPROVED,
                listing_status=ListingStatus.PUBLISHED,
            )
        )

    def get_queryset(self):
        user = self.request.user
        manage_mode = self.request.query_params.get("scope") == "manage"

        if manage_mode and user.is_authenticated and user.is_account_accessible:
            if user.user_category == UserCategory.CUSTOMER_OWNER:
                qs = PropertyListing.objects.select_related(
                    "category", "created_by", "assigned_agent", "verified_by"
                ).prefetch_related("images", "documents", "approval_history").filter(created_by=user)
            else:
                allowed, rec_scope = get_effective_division_permission(user, "01", "view", "01.1")
                if not allowed:
                    raise PermissionDenied("You do not have permission to manage listings.")
                qs = PropertyListing.objects.select_related(
                    "category", "created_by", "assigned_agent", "verified_by"
                ).prefetch_related("images", "documents", "approval_history")
                if rec_scope == RecordScope.ASSIGNED:
                    qs = qs.filter(Q(assigned_agent=user) | Q(created_by=user))
                elif rec_scope == RecordScope.OWN:
                    qs = qs.filter(created_by=user)
        else:
            qs = self._public_queryset()

        # Rich filtering
        params = self.request.query_params
        if manage_mode and params.get("filter_bucket"):
            bucket = params["filter_bucket"].strip().lower()
            if bucket == "pending_verification":
                qs = qs.filter(verification_status=VerificationStatus.PENDING_VERIFICATION)
            elif bucket == "verified":
                qs = qs.filter(verification_status=VerificationStatus.VERIFIED)
            elif bucket == "pending_approval":
                qs = qs.filter(approval_status=ApprovalStatus.PENDING)
            elif bucket == "approved_published":
                qs = qs.filter(
                    approval_status=ApprovalStatus.APPROVED,
                    listing_status__in=[ListingStatus.APPROVED, ListingStatus.PUBLISHED],
                )
            elif bucket == "rejected":
                qs = qs.filter(
                    Q(approval_status=ApprovalStatus.REJECTED)
                    | Q(verification_status=VerificationStatus.REJECTED)
                )
            elif bucket == "needs_correction":
                qs = qs.filter(
                    Q(verification_status=VerificationStatus.NEEDS_CORRECTION)
                    | Q(approval_status=ApprovalStatus.CORRECTION_REQUESTED)
                )
            elif bucket == "suspended_expired":
                qs = qs.filter(
                    listing_status__in=[
                        ListingStatus.UNPUBLISHED,
                        ListingStatus.EXPIRED,
                        ListingStatus.ARCHIVED,
                    ]
                )
        if manage_mode and params.get("verification_status"):
            qs = qs.filter(verification_status=params["verification_status"])
        if manage_mode and params.get("approval_status"):
            qs = qs.filter(approval_status=params["approval_status"])
        if params.get("category"):
            qs = qs.filter(category_id=params["category"])
        if params.get("category_group"):
            qs = qs.filter(category__category_group=params["category_group"])
        if params.get("subtype"):
            qs = qs.filter(subtype__iexact=params["subtype"])
        if params.get("listing_purpose"):
            qs = qs.filter(listing_purpose=params["listing_purpose"])
        if params.get("min_price"):
            qs = qs.filter(price__gte=params["min_price"])
        if params.get("max_price"):
            qs = qs.filter(price__lte=params["max_price"])
        if params.get("city"):
            qs = qs.filter(city__icontains=params["city"])
        if params.get("district"):
            qs = qs.filter(district__icontains=params["district"])
        if params.get("bedrooms"):
            qs = qs.filter(bedrooms__gte=params["bedrooms"])
        if params.get("bathrooms"):
            qs = qs.filter(bathrooms__gte=params["bathrooms"])
        if params.get("min_area"):
            qs = qs.filter(Q(built_up_area__gte=params["min_area"]) | Q(land_area__gte=params["min_area"]))
        if params.get("furnishing_status"):
            qs = qs.filter(furnishing_status=params["furnishing_status"])
        if params.get("listing_status") and manage_mode:
            qs = qs.filter(listing_status=params["listing_status"])
        if params.get("is_featured") in ("true", "1", "yes"):
            qs = qs.filter(is_featured=True)
        if params.get("amenity"):
            amenity = params["amenity"].strip().lower()
            matching_ids = [
                p.id
                for p in qs
                if any(str(a).lower() == amenity for a in (p.amenities or []))
            ]
            qs = qs.filter(id__in=matching_ids)

        # Nearby lat/lng filtering
        if params.get("lat") and params.get("lng"):
            try:
                lat = float(params["lat"])
                lng = float(params["lng"])
                radius_km = float(params.get("radius_km", "25"))
                nearby_ids = []
                for item in qs.exclude(latitude__isnull=True).exclude(longitude__isnull=True):
                    if _haversine_km(lat, lng, float(item.latitude), float(item.longitude)) <= radius_km:
                        nearby_ids.append(item.id)
                qs = qs.filter(id__in=nearby_ids)
            except ValueError:
                pass

        return qs

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user,
            listing_status=ListingStatus.PENDING_APPROVAL,
            approval_status=ApprovalStatus.PENDING,
        )


class PropertyListingDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PropertyListingSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        self.required_division = "01"
        self.required_subsection = "01.1"
        return [HasDivisionPermission()]

    def get_queryset(self):
        return PropertyListing.objects.select_related(
            "category", "created_by", "assigned_agent"
        ).prefetch_related("images", "documents")

    def retrieve(self, request, *args, **kwargs):
        listing = self.get_object()
        if not listing.is_publicly_visible:
            user = request.user
            if not (user.is_authenticated and user.is_account_accessible):
                raise PermissionDenied("This listing is not publicly available.")
            allowed, rec_scope = get_effective_division_permission(user, "01", "view", "01.1")
            if not allowed:
                raise PermissionDenied("You do not have permission to view this listing.")
            if rec_scope == RecordScope.ASSIGNED and listing.assigned_agent_id != user.id and listing.created_by_id != user.id:
                raise PermissionDenied("You can only view listings assigned to or created by you.")
            if rec_scope == RecordScope.OWN and listing.created_by_id != user.id:
                raise PermissionDenied("You can only view your own listings.")
        else:
            record_property_view(
                listing=listing,
                user=request.user if request.user.is_authenticated else None,
                client_ip=request.META.get("REMOTE_ADDR", ""),
            )
            if request.query_params.get("scope") != "manage":
                return Response(PublicPropertyListingSerializer(listing).data)
        return Response(self.get_serializer(listing).data)

    def perform_update(self, serializer):
        listing = self.get_object()
        user = self.request.user
        rec_scope = getattr(self.request, "effective_record_scope", None)
        if rec_scope == RecordScope.ASSIGNED and listing.assigned_agent_id != user.id and listing.created_by_id != user.id:
            raise PermissionDenied("You can only edit listings assigned to you.")
        if rec_scope == RecordScope.OWN and listing.created_by_id != user.id:
            raise PermissionDenied("You can only edit your own listings.")
        serializer.save()

    def perform_destroy(self, instance):
        # Soft-delete / archive to preserve historical listing records
        instance.listing_status = ListingStatus.ARCHIVED
        instance.save(update_fields=["listing_status", "updated_at"])
        instance.soft_delete()


# ---------------------------------------------------------------------------
# 2.3 Property Images & Documents
# ---------------------------------------------------------------------------


class PropertyImageUploadView(APIView):
    parser_classes = [MultiPartParser, FormParser]
    required_division = "01"
    required_subsection = "01.1"
    required_action = "edit"
    permission_classes = [HasDivisionPermission]

    def post(self, request, pk: int):
        listing = get_object_or_404(PropertyListing, pk=pk)
        serializer = PropertyImageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data.get("is_primary"):
            PropertyImage.objects.filter(listing=listing, is_primary=True).update(is_primary=False)
        img = serializer.save(listing=listing, uploaded_by=request.user)
        return Response(PropertyImageSerializer(img).data, status=status.HTTP_201_CREATED)


class PropertyDocumentUploadView(APIView):
    parser_classes = [MultiPartParser, FormParser]
    required_division = "01"
    required_subsection = "01.1"
    required_action = "edit"
    permission_classes = [HasDivisionPermission]

    def post(self, request, pk: int):
        listing = get_object_or_404(PropertyListing, pk=pk)
        serializer = PropertyDocumentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        doc = serializer.save(listing=listing, uploaded_by=request.user)
        return Response(PropertyDocumentSerializer(doc).data, status=status.HTTP_201_CREATED)


# ---------------------------------------------------------------------------
# 2.5 Listing Verification, Approval & History (Integrated inside Manage Listings)
# ---------------------------------------------------------------------------


class ListingVerifyActionView(APIView):
    required_division = "01"
    required_subsection = "01.1"
    required_action = "approve"
    permission_classes = [HasDivisionPermission]

    def post(self, request, pk: int):
        if request.user.user_category in (
            UserCategory.INDEPENDENT_AGENT,
            UserCategory.CUSTOMER_OWNER,
        ):
            raise PermissionDenied("Agents and customers cannot verify property listings.")
        listing = get_object_or_404(PropertyListing, pk=pk)
        serializer = ListingVerifyActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        history = verify_listing(
            listing=listing,
            verification_status=serializer.validated_data["verification_status"],
            actor=request.user,
            notes=serializer.validated_data.get("verification_notes", ""),
            checklist=serializer.validated_data.get("verification_checklist", {}),
        )
        return Response(
            {
                "listing": PropertyListingSerializer(listing).data,
                "history": ListingApprovalHistorySerializer(history).data,
            },
            status=status.HTTP_200_OK,
        )


class ListingReviewActionView(APIView):
    required_division = "01"
    required_subsection = "01.1"
    required_action = "approve"
    permission_classes = [HasDivisionPermission]

    def post(self, request, pk: int):
        if request.user.user_category in (
            UserCategory.INDEPENDENT_AGENT,
            UserCategory.CUSTOMER_OWNER,
        ):
            raise PermissionDenied("Agents and customers cannot approve or reject listings.")
        listing = get_object_or_404(PropertyListing, pk=pk)
        serializer = ListingReviewActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        history = review_listing(
            listing=listing,
            action=serializer.validated_data["action"],
            actor=request.user,
            reason=serializer.validated_data.get("reason", ""),
        )
        return Response(
            {
                "listing": PropertyListingSerializer(listing).data,
                "history": ListingApprovalHistorySerializer(history).data,
            },
            status=status.HTTP_200_OK,
        )


class ListingHistoryView(APIView):
    required_division = "01"
    required_subsection = "01.1"
    required_action = "view"
    permission_classes = [HasDivisionPermission]

    def get(self, request, pk: int):
        listing = get_object_or_404(PropertyListing, pk=pk)
        user = request.user
        rec_scope = getattr(request, "effective_record_scope", None)
        if rec_scope == RecordScope.OWN and listing.created_by_id != user.id:
            raise PermissionDenied("You can only view history for your own listings.")
        history = listing.approval_history.select_related("performed_by").all()
        return Response(ListingApprovalHistorySerializer(history, many=True).data)


# ---------------------------------------------------------------------------
# 2.6 Featured & Promoted Listings
# ---------------------------------------------------------------------------


class FeaturedPromotionListCreateView(generics.ListCreateAPIView):
    serializer_class = FeaturedListingPromotionSerializer
    required_division = "01"
    required_subsection = "01.5"
    permission_classes = [HasDivisionPermission]

    def get_queryset(self):
        return FeaturedListingPromotion.objects.select_related("listing", "created_by")

    def perform_create(self, serializer):
        promo = serializer.save(created_by=self.request.user)
        if promo.status == PromotionStatus.ACTIVE:
            promo.listing.is_featured = True
            promo.listing.save(update_fields=["is_featured", "updated_at"])


class FeaturedPromotionDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = FeaturedListingPromotion.objects.select_related("listing", "created_by")
    serializer_class = FeaturedListingPromotionSerializer
    required_division = "01"
    required_subsection = "01.5"
    permission_classes = [HasDivisionPermission]

    def perform_update(self, serializer):
        promo = serializer.save()
        promo.listing.is_featured = promo.status == PromotionStatus.ACTIVE
        promo.listing.save(update_fields=["is_featured", "updated_at"])


# ---------------------------------------------------------------------------
# 2.8 Property Enquiries & Visit Requests (with automatic CRM integration)
# ---------------------------------------------------------------------------


class PropertyEnquiryListCreateView(generics.ListCreateAPIView):
    serializer_class = PropertyEnquirySerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [AllowAny()]
        return [IsActiveAccount()]

    def get_queryset(self):
        user = self.request.user
        qs = PropertyEnquiry.objects.select_related("listing", "customer", "assigned_to", "crm_lead")

        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(customer=user) | Q(enquirer_email__iexact=user.email))
        if user.user_category == UserCategory.INDEPENDENT_AGENT:
            return qs.filter(Q(assigned_to=user) | Q(listing__assigned_agent=user))

        allowed, rec_scope = get_effective_division_permission(user, "01", "view", "01.6")
        if not allowed:
            raise PermissionDenied("You do not have permission to view property enquiries.")
        if rec_scope == RecordScope.ASSIGNED:
            return qs.filter(assigned_to=user)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        listing = serializer.validated_data.pop("listing")
        enquiry, created = create_property_enquiry(
            listing=listing,
            validated_data=serializer.validated_data,
            user=request.user if request.user.is_authenticated else None,
        )
        return Response(
            self.get_serializer(enquiry).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class PropertyVisitRequestListCreateView(generics.ListCreateAPIView):
    serializer_class = PropertyVisitRequestSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [AllowAny()]
        return [IsActiveAccount()]

    def get_queryset(self):
        user = self.request.user
        qs = PropertyVisitRequest.objects.select_related("listing", "customer", "assigned_to", "crm_site_visit")

        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(customer=user) | Q(visitor_email__iexact=user.email))
        if user.user_category == UserCategory.INDEPENDENT_AGENT:
            return qs.filter(Q(assigned_to=user) | Q(listing__assigned_agent=user))

        allowed, rec_scope = get_effective_division_permission(user, "01", "view", "01.6")
        if not allowed:
            raise PermissionDenied("You do not have permission to view visit requests.")
        if rec_scope == RecordScope.ASSIGNED:
            return qs.filter(assigned_to=user)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        listing = serializer.validated_data.pop("listing")
        visit, created = create_visit_request(
            listing=listing,
            validated_data=serializer.validated_data,
            user=request.user if request.user.is_authenticated else None,
        )
        return Response(
            self.get_serializer(visit).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class PropertyVisitRequestDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = PropertyVisitRequestSerializer
    permission_classes = [IsActiveAccount]

    def get_queryset(self):
        user = self.request.user
        qs = PropertyVisitRequest.objects.select_related("listing", "customer", "assigned_to", "crm_site_visit")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(customer=user) | Q(visitor_email__iexact=user.email))
        if user.user_category == UserCategory.INDEPENDENT_AGENT:
            return qs.filter(Q(assigned_to=user) | Q(listing__assigned_agent=user))
        allowed, _ = get_effective_division_permission(user, "01", "edit", "01.6")
        if not allowed:
            raise PermissionDenied("You do not have permission to update visit requests.")
        return qs

    def perform_update(self, serializer):
        update_visit_request(self.get_object(), serializer.validated_data)


# ---------------------------------------------------------------------------
# Favourites & Listing Performance
# ---------------------------------------------------------------------------


class PropertyFavouriteListCreateView(generics.ListCreateAPIView):
    serializer_class = PropertyFavouriteSerializer
    permission_classes = [IsActiveAccount]

    def get_queryset(self):
        return PropertyFavourite.objects.select_related("listing").filter(user=self.request.user)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        listing = serializer.validated_data["listing"]
        if not listing.is_publicly_visible:
            raise PermissionDenied("Only approved, published listings can be favourited.")
        fav, created = PropertyFavourite.objects.get_or_create(
            user=request.user, listing=listing
        )
        if created:
            PropertyActivityLog.objects.create(
                listing=listing,
                activity_type=ActivityType.FAVOURITE,
                user=request.user,
            )
        return Response(
            self.get_serializer(fav).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class PropertyFavouriteDeleteView(generics.DestroyAPIView):
    permission_classes = [IsActiveAccount]

    def get_queryset(self):
        return PropertyFavourite.objects.filter(user=self.request.user)


class ListingPerformanceView(APIView):
    required_division = "01"
    required_subsection = "01.7"
    required_action = "view"
    permission_classes = [HasDivisionPermission]

    def get(self, request):
        listing_id = request.query_params.get("listing_id")
        qs = PropertyListing.objects.all()
        if listing_id:
            qs = qs.filter(id=listing_id)

        listings_data = []
        for prop in qs[:50]:
            views = PropertyActivityLog.objects.filter(
                listing=prop, activity_type=ActivityType.VIEW
            ).count()
            favourites = PropertyFavourite.objects.filter(listing=prop).count()
            enquiries = PropertyEnquiry.objects.filter(listing=prop).count()
            visits = PropertyVisitRequest.objects.filter(listing=prop).count()
            listings_data.append(
                {
                    "listing_id": prop.id,
                    "reference_number": prop.reference_number,
                    "title": prop.title,
                    "listing_status": prop.listing_status,
                    "views": views,
                    "favourites": favourites,
                    "enquiries": enquiries,
                    "visit_requests": visits,
                }
            )

        status_distribution = list(
            PropertyListing.objects.values("listing_status").annotate(count=Count("id"))
        )
        return Response(
            {
                "total_listings": PropertyListing.objects.count(),
                "published_listings": PropertyListing.objects.filter(
                    approval_status=ApprovalStatus.APPROVED,
                    listing_status=ListingStatus.PUBLISHED,
                ).count(),
                "status_distribution": status_distribution,
                "listings": listings_data,
            }
        )
