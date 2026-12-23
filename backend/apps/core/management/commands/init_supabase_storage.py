from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.core.storage import get_supabase_client


class Command(BaseCommand):
    help = "Create or verify the configured Supabase Storage bucket."

    def handle(self, *args, **options):
        if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
            raise CommandError(
                "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in environment."
            )

        bucket_name = settings.SUPABASE_STORAGE_BUCKET
        is_public = settings.SUPABASE_STORAGE_PUBLIC
        client = get_supabase_client()

        existing = client.storage.list_buckets()
        bucket_names = {
            (b.name if hasattr(b, "name") else b.get("name"))
            for b in (existing or [])
        }

        if bucket_name in bucket_names:
            self.stdout.write(
                self.style.SUCCESS(f"Supabase Storage bucket '{bucket_name}' already exists.")
            )
            return

        client.storage.create_bucket(
            bucket_name,
            options={"public": is_public},
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"Created Supabase Storage bucket '{bucket_name}' (public={is_public})."
            )
        )
