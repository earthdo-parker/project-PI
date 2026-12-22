<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class ActiveIngredient extends Model
{
    protected $fillable = ['name', 'description', 'reference_code'];

    public function catalogMedicines(): BelongsToMany
    {
        return $this->belongsToMany(MedicineCatalog::class, 'medicine_ingredients')
            ->withPivot('amount')
            ->withTimestamps();
    }
}
