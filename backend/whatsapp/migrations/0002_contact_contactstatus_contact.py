from django.db import migrations, models
import django.db.models.deletion


def backfill_contacts(apps, schema_editor):
    Contact = apps.get_model("whatsapp", "Contact")
    ContactStatus = apps.get_model("whatsapp", "ContactStatus")

    for contact_status in ContactStatus.objects.all().iterator():
        contact_name = (contact_status.contact_name or "").strip()

        if not contact_name:
            continue

        contact, _created = Contact.objects.get_or_create(name=contact_name)
        contact_status.contact = contact
        contact_status.save(update_fields=["contact"])


def reverse_backfill_contact_names(apps, schema_editor):
    ContactStatus = apps.get_model("whatsapp", "ContactStatus")

    for contact_status in ContactStatus.objects.select_related("contact").all().iterator():
        contact_status.contact_name = contact_status.contact.name
        contact_status.save(update_fields=["contact_name"])


class Migration(migrations.Migration):

    dependencies = [
        ("whatsapp", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="Contact",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=255, unique=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "ordering": ["name"],
            },
        ),
        migrations.AddField(
            model_name="contactstatus",
            name="contact",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="statuses",
                to="whatsapp.contact",
            ),
        ),
        migrations.RunPython(backfill_contacts, reverse_backfill_contact_names),
        migrations.RemoveField(
            model_name="contactstatus",
            name="contact_name",
        ),
        migrations.AlterField(
            model_name="contactstatus",
            name="contact",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="statuses",
                to="whatsapp.contact",
            ),
        ),
    ]
