from django.db import migrations

CATEGORIES = [
    # Residential Properties
    ("Apartment / Flat", "apartment-flat", "residential"),
    ("Independent House", "independent-house", "residential"),
    ("Villa", "villa", "residential"),
    ("Residential Plot", "residential-plot", "residential"),
    ("Residential Building", "residential-building", "residential"),
    # Commercial Properties
    ("Commercial Building", "commercial-building", "commercial"),
    ("Office Space", "office-space", "commercial"),
    ("Shop / Retail Space", "shop-retail-space", "commercial"),
    ("Commercial Plot", "commercial-plot", "commercial"),
    ("Warehouse", "warehouse", "commercial"),
    ("Industrial Property", "industrial-property", "commercial"),
    # Other
    ("Other", "other", "other"),
]


def seed_categories(apps, schema_editor):
    PropertyCategory = apps.get_model("marketplace", "PropertyCategory")
    for name, slug, group in CATEGORIES:
        PropertyCategory.objects.update_or_create(
            slug=slug,
            defaults={
                "name": name,
                "category_group": group,
                "is_active": True,
            },
        )


def unseed_categories(apps, schema_editor):
    # Preserve existing category records referenced by listings; no destructive delete.
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("marketplace", "0004_alter_propertycategory_category_group"),
    ]

    operations = [
        migrations.RunPython(seed_categories, unseed_categories),
    ]
