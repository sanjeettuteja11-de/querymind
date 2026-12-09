from django.db import migrations, models
import uuid


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="DataSource",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("name", models.CharField(max_length=120)),
                ("source_type", models.CharField(choices=[("postgres", "PostgreSQL"), ("mysql", "MySQL"), ("file", "File Upload")], max_length=20)),
                ("credentials_token", models.TextField(blank=True)),
                ("file_path", models.CharField(blank=True, max_length=500)),
                ("is_active", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("last_connected_at", models.DateTimeField(blank=True, null=True)),
            ],
            options={"ordering": ["-created_at"], "db_table": "data_source"},
        ),
    ]
