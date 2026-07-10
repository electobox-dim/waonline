from django.db import models


class Contact(models.Model):
    name = models.CharField(max_length=255, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class ContactStatus(models.Model):
    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="statuses")
    status_message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "contact status"
        verbose_name_plural = "contact statuses"

    def __str__(self):
        return f"{self.contact}: {self.status_message}" if self.status_message else str(self.contact)


class ContactSession(models.Model):
    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="sessions")
    started_at = models.DateTimeField()
    last_active_at = models.DateTimeField()
    ended_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at"]

    @property
    def status(self):
        return "ended" if self.ended_at else "active"

    @property
    def duration(self):
        end = self.ended_at or self.last_active_at
        total_seconds = int((end - self.started_at).total_seconds())
        hours, remainder = divmod(total_seconds, 3600)
        minutes, seconds = divmod(remainder, 60)

        return f"{hours:02}:{minutes:02}:{seconds:02}"

    def __str__(self):
        return f"{self.contact}: {self.started_at}"
