from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import AccountStatus, AccountStatusHistory, User, UserCategory


class Command(BaseCommand):
    help = "Securely create the initial Platform Owner / Super Admin account."

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True, help="Platform Owner email address")
        parser.add_argument("--username", required=True, help="Platform Owner username")
        parser.add_argument("--first-name", required=True, help="First name")
        parser.add_argument("--last-name", default="", help="Last name")
        parser.add_argument("--password", required=True, help="Initial strong password")
        parser.add_argument(
            "--force",
            action="store_true",
            help="Allow creating an additional Platform Owner if one already exists",
        )

    def handle(self, *args, **options):
        existing = User.all_objects.filter(
            user_category=UserCategory.PLATFORM_OWNER, is_deleted=False
        ).exists()
        if existing and not options["force"]:
            raise CommandError(
                "A Platform Owner account already exists. Pass --force only if explicitly authorized."
            )

        user = User.objects.create_superuser(
            email=options["email"],
            username=options["username"],
            password=options["password"],
            first_name=options["first_name"],
            last_name=options["last_name"],
            account_status=AccountStatus.ACTIVE,
        )
        AccountStatusHistory.objects.create(
            user=user,
            previous_status="",
            new_status=AccountStatus.ACTIVE,
            reason="Initial Platform Owner setup via management command.",
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"Platform Owner created successfully: {user.email} (id={user.id})"
            )
        )
