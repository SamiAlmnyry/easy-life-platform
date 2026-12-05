<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\HasApiTokens;

class Worker extends Authenticatable
{
    use HasApiTokens, HasFactory, SoftDeletes;

    public const STATUS_PENDING = 'pending';
    public const STATUS_APPROVED = 'approved';
    public const STATUS_REJECTED = 'rejected';

    public const AVAILABILITY_AVAILABLE = 'available';
    public const AVAILABILITY_BUSY = 'busy';
    public const TOKEN_ABILITY = 'worker';

    protected $fillable = [
        'profession_id',
        'name',
        'phone',
        'password',
        'avatar',
        'region',
        'bio',
        'experience_years',
        'proof_document',
        'is_verified',
        'verification_status',
        'rejection_reason',
        'reviewed_at',
        'deletion_reason',
        'availability_status',
    ];

    protected $hidden = [
        'password',
    ];

    protected $appends = [
        'avatar_url',
        'proof_document_url',
    ];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'is_verified' => 'boolean',
            'experience_years' => 'integer',
            'reviewed_at' => 'datetime',
        ];
    }

    public function profession(): BelongsTo
    {
        return $this->belongsTo(Profession::class);
    }

    public function getAvatarUrlAttribute(): ?string
    {
        return $this->avatar ? url(Storage::url($this->avatar)) : null;
    }

    public function getProofDocumentUrlAttribute(): ?string
    {
        return $this->proof_document ? url(Storage::url($this->proof_document)) : null;
    }

    /**
     * الفنيون الموثقون والمعتمدون فقط (للنتائج العامة للعملاء).
     */
    public function scopeVerified(Builder $query): Builder
    {
        return $query
            ->where('is_verified', true)
            ->where('verification_status', self::STATUS_APPROVED);
    }

    /**
     * الفنيون غير الموثقين (قيد المراجعة أو المرفوضون) لعرضهم في لوحة المدير.
     */
    public function scopeUnverified(Builder $query): Builder
    {
        return $query->where('is_verified', false);
    }

    /**
     * الفنيون المتاحون حالياً للعمل.
     */
    public function scopeAvailable(Builder $query): Builder
    {
        return $query->where('availability_status', self::AVAILABILITY_AVAILABLE);
    }

    /**
     * البحث والتصفية حسب التخصص والمنطقة وكلمة البحث.
     */
    public function scopeFilter(Builder $query, array $filters): Builder
    {
        return $query
            ->when(! empty($filters['profession_id']), function (Builder $q) use ($filters) {
                $q->where('profession_id', $filters['profession_id']);
            })
            ->when(! empty($filters['region']), function (Builder $q) use ($filters) {
                $q->where('region', 'like', '%' . trim($filters['region']) . '%');
            })
            ->when(! empty($filters['search']), function (Builder $q) use ($filters) {
                $term = '%' . trim($filters['search']) . '%';
                $q->where(function (Builder $sub) use ($term) {
                    $sub->where('name', 'like', $term)
                        ->orWhere('region', 'like', $term);
                });
            });
    }
}