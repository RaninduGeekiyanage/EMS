<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\PublicHoliday;
use App\Models\RosterEntry;
use App\Models\Shift;
use App\Models\ShiftAssignment;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

final class ShiftService
{
    /**
     * Get list of shifts.
     *
     * @return Collection<int, Shift>
     */
    public function listShifts(bool $onlyActive = false): Collection
    {
        $query = Shift::query()
            ->withCount('assignments')
            ->orderBy('name');

        if ($onlyActive) {
            $query->where('is_active', true);
        }

        return $query->get();
    }

    /**
     * Create a new shift definition.
     *
     * @param  array<string, mixed>  $data
     */
    public function createShift(array $data): Shift
    {
        return DB::transaction(function () use ($data): Shift {
            $shift = new Shift([
                'name' => $data['name'],
                'code' => strtoupper($data['code']),
                'shift_type' => $data['shift_type'] ?? 'regular',
                'start_time' => $data['start_time'],
                'end_time' => $data['end_time'],
                'break_minutes' => (int) ($data['break_minutes'] ?? 60),
                'grace_minutes' => (int) ($data['grace_minutes'] ?? 10),
                'ot_threshold_minutes' => (int) ($data['ot_threshold_minutes'] ?? 480),
                'is_night_shift' => (bool) ($data['is_night_shift'] ?? false),
                'in_window_before_start' => (int) ($data['in_window_before_start'] ?? 60),
                'in_window_after_start' => (int) ($data['in_window_after_start'] ?? 120),
                'out_window_before_end' => (int) ($data['out_window_before_end'] ?? 120),
                'out_window_after_end' => (int) ($data['out_window_after_end'] ?? 180),
                'first_half_end_time' => $data['first_half_end_time'] ?? null,
                'second_half_start_time' => $data['second_half_start_time'] ?? null,
                'early_in_as_ot' => (bool) ($data['early_in_as_ot'] ?? false),
                'early_in_as_att_in' => (bool) ($data['early_in_as_att_in'] ?? true),
                'ot_start_time' => $data['ot_start_time'] ?? null,
                'punch_mode' => (string) ($data['punch_mode'] ?? 'first_last'),
                'break_deduction_type' => (string) ($data['break_deduction_type'] ?? 'auto_deduct'),
                'min_work_hours_for_break' => (int) ($data['min_work_hours_for_break'] ?? 300),
                'color' => $data['color'] ?? null,
                'description' => $data['description'] ?? null,
                'is_active' => (bool) ($data['is_active'] ?? true),
            ]);

            $shift->working_minutes = isset($data['working_minutes']) && (int) $data['working_minutes'] > 0
                ? (int) $data['working_minutes']
                : $shift->calculateWorkingMinutes();

            $shift->save();

            return $shift;
        });
    }

    /**
     * Update an existing shift definition.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateShift(Shift $shift, array $data): Shift
    {
        return DB::transaction(function () use ($shift, $data): Shift {
            $shift->fill([
                'name' => $data['name'],
                'code' => strtoupper($data['code']),
                'shift_type' => $data['shift_type'] ?? $shift->shift_type,
                'start_time' => $data['start_time'],
                'end_time' => $data['end_time'],
                'break_minutes' => (int) ($data['break_minutes'] ?? $shift->break_minutes),
                'grace_minutes' => (int) ($data['grace_minutes'] ?? $shift->grace_minutes),
                'ot_threshold_minutes' => (int) ($data['ot_threshold_minutes'] ?? $shift->ot_threshold_minutes),
                'is_night_shift' => (bool) ($data['is_night_shift'] ?? $shift->is_night_shift),
                'in_window_before_start' => (int) ($data['in_window_before_start'] ?? $shift->in_window_before_start ?? 60),
                'in_window_after_start' => (int) ($data['in_window_after_start'] ?? $shift->in_window_after_start ?? 120),
                'out_window_before_end' => (int) ($data['out_window_before_end'] ?? $shift->out_window_before_end ?? 120),
                'out_window_after_end' => (int) ($data['out_window_after_end'] ?? $shift->out_window_after_end ?? 180),
                'first_half_end_time' => $data['first_half_end_time'] ?? $shift->first_half_end_time,
                'second_half_start_time' => $data['second_half_start_time'] ?? $shift->second_half_start_time,
                'early_in_as_ot' => (bool) ($data['early_in_as_ot'] ?? $shift->early_in_as_ot),
                'early_in_as_att_in' => (bool) ($data['early_in_as_att_in'] ?? $shift->early_in_as_att_in),
                'ot_start_time' => $data['ot_start_time'] ?? $shift->ot_start_time,
                'punch_mode' => (string) ($data['punch_mode'] ?? $shift->punch_mode ?? 'first_last'),
                'break_deduction_type' => (string) ($data['break_deduction_type'] ?? $shift->break_deduction_type ?? 'auto_deduct'),
                'min_work_hours_for_break' => (int) ($data['min_work_hours_for_break'] ?? $shift->min_work_hours_for_break ?? 300),
                'color' => $data['color'] ?? $shift->color,
                'description' => $data['description'] ?? $shift->description,
                'is_active' => (bool) ($data['is_active'] ?? $shift->is_active),
            ]);

            $shift->working_minutes = isset($data['working_minutes']) && (int) $data['working_minutes'] > 0
                ? (int) $data['working_minutes']
                : $shift->calculateWorkingMinutes();

            $shift->save();

            return $shift;
        });
    }

    /**
     * Delete a shift with safety validation against active rosters.
     */
    public function deleteShift(Shift $shift): bool
    {
        if (! $shift->canBeDeleted()) {
            throw new \DomainException("Cannot delete shift '{$shift->name}' ({$shift->code}) because it is actively referenced in duty rosters or contractual employee assignments. Please deactivate the shift instead to preserve historical records.");
        }

        return (bool) $shift->delete();
    }

    /**
     * Seed 4 Sri Lankan industry standard shift presets into the active tenant.
     *
     * @return array<int, Shift>
     */
    public function seedStandardTemplates(): array
    {
        $presets = [
            [
                'name' => 'General Day Shift',
                'code' => 'GEN-DAY',
                'shift_type' => 'regular',
                'start_time' => '08:30',
                'end_time' => '17:00',
                'break_minutes' => 60,
                'grace_minutes' => 10,
                'ot_threshold_minutes' => 480,
                'is_night_shift' => false,
                'punch_mode' => 'first_last',
                'break_deduction_type' => 'auto_deduct',
                'min_work_hours_for_break' => 300,
                'color' => '#3B82F6',
                'description' => 'Standard commercial/office day shift under Sri Lanka Shop & Office Act (8h worked + 1h meal break).',
                'is_active' => true,
            ],
            [
                'name' => 'Morning Shift (A)',
                'code' => 'ROT-MORN',
                'shift_type' => 'rotational',
                'start_time' => '06:00',
                'end_time' => '14:00',
                'break_minutes' => 30,
                'grace_minutes' => 10,
                'ot_threshold_minutes' => 480,
                'is_night_shift' => false,
                'punch_mode' => 'actual_segments',
                'break_deduction_type' => 'actual_punches',
                'min_work_hours_for_break' => 240,
                'color' => '#10B981',
                'description' => 'First rotation for manufacturing, services and hospitality operations.',
                'is_active' => true,
            ],
            [
                'name' => 'Evening Shift (B)',
                'code' => 'ROT-EVE',
                'shift_type' => 'rotational',
                'start_time' => '14:00',
                'end_time' => '22:00',
                'break_minutes' => 30,
                'grace_minutes' => 10,
                'ot_threshold_minutes' => 480,
                'is_night_shift' => false,
                'punch_mode' => 'first_last',
                'break_deduction_type' => 'auto_deduct',
                'min_work_hours_for_break' => 240,
                'color' => '#F59E0B',
                'description' => 'Second rotation for continuous shift cycles.',
                'is_active' => true,
            ],
            [
                'name' => 'Night Shift (C)',
                'code' => 'ROT-NIGHT',
                'shift_type' => 'night',
                'start_time' => '22:00',
                'end_time' => '06:00',
                'break_minutes' => 30,
                'grace_minutes' => 10,
                'ot_threshold_minutes' => 480,
                'is_night_shift' => true,
                'punch_mode' => 'first_last',
                'break_deduction_type' => 'auto_deduct',
                'min_work_hours_for_break' => 240,
                'color' => '#8B5CF6',
                'description' => 'Overnight cross-midnight shift eligible for statutory night allowance.',
                'is_active' => true,
            ],
            [
                'name' => 'Half-Day Saturday Shift',
                'code' => 'SAT-HALF',
                'shift_type' => 'half_day',
                'start_time' => '08:30',
                'end_time' => '13:00',
                'break_minutes' => 0,
                'grace_minutes' => 10,
                'ot_threshold_minutes' => 270,
                'is_night_shift' => false,
                'punch_mode' => 'first_last',
                'break_deduction_type' => 'no_deduction',
                'min_work_hours_for_break' => 300,
                'color' => '#EC4899',
                'description' => 'Saturday half-day shift satisfying the 45-hour weekly Shop & Office Act cap.',
                'is_active' => true,
            ],
            [
                'name' => 'Flexible Core Hours Shift',
                'code' => 'FLEX-CORE',
                'shift_type' => 'flexible',
                'start_time' => '08:00',
                'end_time' => '18:00',
                'break_minutes' => 60,
                'grace_minutes' => 15,
                'ot_threshold_minutes' => 480,
                'is_night_shift' => false,
                'punch_mode' => 'first_last',
                'break_deduction_type' => 'auto_deduct',
                'min_work_hours_for_break' => 300,
                'color' => '#06B6D4',
                'description' => 'Flexible sliding window with required 8 hours daily presence.',
                'is_active' => true,
            ],
        ];

        $created = [];
        foreach ($presets as $preset) {
            $shift = Shift::firstOrCreate(
                ['code' => $preset['code']],
                $preset
            );
            $created[] = $shift;
        }

        return $created;
    }

    /**
     * Assign a shift to an employee or multiple employees in bulk.
     *
     * @param  array<string, mixed>  $data
     * @return array<int, ShiftAssignment>|ShiftAssignment
     */
    public function assignShift(array $data): array|ShiftAssignment
    {
        return DB::transaction(static function () use ($data): array|ShiftAssignment {
            $employeeIds = ! empty($data['employee_ids'])
                ? (array) $data['employee_ids']
                : [$data['employee_id']];

            $created = [];
            foreach ($employeeIds as $empId) {
                $created[] = ShiftAssignment::create([
                    'employee_id' => $empId,
                    'shift_id' => $data['shift_id'],
                    'effective_from' => $data['effective_from'],
                    'effective_to' => $data['effective_to'] ?? null,
                ]);
            }

            return count($created) === 1 ? $created[0] : $created;
        });
    }

    /**
     * Delete/unassign a shift assignment.
     */
    public function removeAssignment(ShiftAssignment $assignment): bool
    {
        return (bool) $assignment->delete();
    }

    /**
     * Unified resolution of an employee's scheduled status on a specific date.
     * Single source of truth across Roster, Daily Attendance, Timesheet, and Shift Swaps.
     *
     * @param  Employee  $employee
     * @param  CarbonInterface  $date
     * @param  RosterEntry|null  $preloadedRoster
     * @param  LeaveRequest|null  $preloadedLeave
     * @param  PublicHoliday|null  $preloadedHoliday
     * @return array{
     *     schedule_type: string,
     *     is_off: bool,
     *     label: string,
     *     shift: ?Shift,
     *     shift_times: ?string,
     *     roster_entry: ?RosterEntry,
     *     leave: ?LeaveRequest,
     *     holiday: ?PublicHoliday,
     *     source: string
     * }
     */
    public function resolveDailySchedule(
        Employee $employee,
        CarbonInterface $date,
        ?RosterEntry $preloadedRoster = null,
        ?LeaveRequest $preloadedLeave = null,
        ?PublicHoliday $preloadedHoliday = null
    ): array {
        $dateString = $date->toDateString();

        // 1. Check for approved leave (excluding short leaves, which are intra-day waivers)
        $leave = $preloadedLeave ?? LeaveRequest::where('employee_id', $employee->id)
            ->where('status', 'approved')
            ->where('is_short_leave', false)
            ->whereDate('start_date', '<=', $dateString)
            ->whereDate('end_date', '>=', $dateString)
            ->with('leaveType:id,name,code')
            ->first();

        if ($leave !== null && ! $leave->is_short_leave && ! $leave->is_half_day) {
            $leaveName = $leave->leaveType?->name ?? 'Approved Leave';

            return [
                'schedule_type' => 'leave',
                'is_off' => true,
                'label' => "Leave: {$leaveName}",
                'shift' => null,
                'shift_times' => null,
                'roster_entry' => null,
                'leave' => $leave,
                'holiday' => null,
                'source' => 'leave',
            ];
        }

        // 2. Check for public/company holiday
        $holiday = $preloadedHoliday ?? $this->isHoliday($date);

        // 3. Check for specific published roster entry on this date
        $rosterEntry = $preloadedRoster ?? RosterEntry::where('employee_id', $employee->id)
            ->whereDate('roster_date', $dateString)
            ->where(function ($query) {
                $query->whereIn('status', ['published', 'locked'])
                    ->orWhere('is_overridden', true)
                    ->orWhereHas('roster', function ($r) {
                        $r->where('status', '!=', 'archived');
                    })
                    ->orWhereNull('roster_id');
            })
            ->with('shift')
            ->first();

        if ($rosterEntry !== null) {
            if ($rosterEntry->schedule_type === 'rest_day' || $rosterEntry->schedule_type === 'off') {
                return [
                    'schedule_type' => 'rest_day',
                    'is_off' => true,
                    'label' => 'Rest Day (Off)',
                    'shift' => null,
                    'shift_times' => null,
                    'roster_entry' => $rosterEntry,
                    'leave' => $leave,
                    'holiday' => $holiday,
                    'source' => 'roster',
                ];
            }

            if ($rosterEntry->shift !== null) {
                $start = substr($rosterEntry->shift->start_time, 0, 5);
                $end = substr($rosterEntry->shift->end_time, 0, 5);

                $label = $leave !== null
                    ? "Half-Day Leave ({$leave->leaveType?->name}) / {$rosterEntry->shift->name}"
                    : $rosterEntry->shift->name;

                return [
                    'schedule_type' => $leave !== null ? 'half_day' : 'shift',
                    'is_off' => false,
                    'label' => $label,
                    'shift' => $rosterEntry->shift,
                    'shift_times' => "{$start} - {$end}",
                    'roster_entry' => $rosterEntry,
                    'leave' => $leave,
                    'holiday' => $holiday,
                    'source' => 'roster',
                ];
            }
        }

        // 4. Contractual baseline ShiftAssignment fallback
        $assignment = ShiftAssignment::where('employee_id', $employee->id)
            ->where('effective_from', '<=', $dateString)
            ->where(static function ($q) use ($dateString) {
                $q->whereNull('effective_to')
                    ->orWhere('effective_to', '>=', $dateString);
            })
            ->latest('effective_from')
            ->with('shift')
            ->first();

        if ($assignment?->shift !== null) {
            $start = substr($assignment->shift->start_time, 0, 5);
            $end = substr($assignment->shift->end_time, 0, 5);

            $label = $leave !== null
                ? "Half-Day Leave ({$leave->leaveType?->name}) / {$assignment->shift->name}"
                : $assignment->shift->name;

            return [
                'schedule_type' => $leave !== null ? 'half_day' : 'shift',
                'is_off' => false,
                'label' => $label,
                'shift' => $assignment->shift,
                'shift_times' => "{$start} - {$end}",
                'roster_entry' => null,
                'leave' => $leave,
                'holiday' => $holiday,
                'source' => 'assignment',
            ];
        }

        // 4b. Tenant Default Weekly Pattern fallback (for fixed office schedules without monthly roster)
        $tenantModel = $employee->tenant_id ? \App\Models\Tenant::find($employee->tenant_id) : null;
        $defaultWeeklyPatternId = $tenantModel?->getSetting('default_weekly_pattern_id');
        if (! empty($defaultWeeklyPatternId)) {
            $weeklyPattern = \App\Models\RosterPattern::where('id', $defaultWeeklyPatternId)
                ->where('pattern_type', 'weekly')
                ->where('is_active', true)
                ->first();

            if ($weeklyPattern && is_array($weeklyPattern->pattern_data)) {
                $dayIndex = (int) $date->dayOfWeekIso - 1;
                $dayConfig = collect($weeklyPattern->pattern_data)->first(function ($item, $key) use ($dayIndex) {
                    return isset($item['day']) ? (int) $item['day'] === $dayIndex : (int) $key === $dayIndex;
                });

                if (! $dayConfig || ! empty($dayConfig['is_rest_day']) || empty($dayConfig['shift_id'])) {
                    return [
                        'schedule_type' => 'rest_day',
                        'is_off' => true,
                        'label' => 'Rest Day (Weekly Pattern)',
                        'shift' => null,
                        'shift_times' => null,
                        'roster_entry' => null,
                        'leave' => $leave,
                        'holiday' => $holiday,
                        'source' => 'weekly_pattern',
                    ];
                }

                $patternShift = Shift::find($dayConfig['shift_id']);
                if ($patternShift !== null) {
                    $start = substr($patternShift->start_time, 0, 5);
                    $end = substr($patternShift->end_time, 0, 5);
                    $label = $leave !== null
                        ? "Half-Day Leave ({$leave->leaveType?->name}) / {$patternShift->name}"
                        : $patternShift->name;

                    return [
                        'schedule_type' => $leave !== null ? 'half_day' : 'shift',
                        'is_off' => false,
                        'label' => $label,
                        'shift' => $patternShift,
                        'shift_times' => "{$start} - {$end}",
                        'roster_entry' => null,
                        'leave' => $leave,
                        'holiday' => $holiday,
                        'source' => 'weekly_pattern',
                    ];
                }
            }
        }

        if ($leave !== null) {
            // Half-day leave with no underlying shift
            return [
                'schedule_type' => 'half_day',
                'is_off' => false,
                'label' => "Half-Day Leave ({$leave->leaveType?->name})",
                'shift' => null,
                'shift_times' => null,
                'roster_entry' => null,
                'leave' => $leave,
                'holiday' => $holiday,
                'source' => 'leave',
            ];
        }

        // 5. Public Holiday (when no roster or assignment is scheduled)
        if ($holiday !== null) {
            return [
                'schedule_type' => 'holiday',
                'is_off' => true,
                'label' => "Holiday: {$holiday->name}",
                'shift' => null,
                'shift_times' => null,
                'roster_entry' => null,
                'leave' => null,
                'holiday' => $holiday,
                'source' => 'holiday',
            ];
        }

        // 6. Sunday Default (unassigned)
        if ($date->isSunday()) {
            return [
                'schedule_type' => 'rest_day',
                'is_off' => true,
                'label' => 'Rest Day (Sunday)',
                'shift' => null,
                'shift_times' => null,
                'roster_entry' => null,
                'leave' => null,
                'holiday' => null,
                'source' => 'sunday_default',
            ];
        }

        // 7. Unassigned
        return [
            'schedule_type' => 'unassigned',
            'is_off' => false,
            'label' => 'Unassigned Shift',
            'shift' => null,
            'shift_times' => null,
            'roster_entry' => null,
            'leave' => null,
            'holiday' => null,
            'source' => 'none',
        ];
    }

    /**
     * Find effective shift for an employee on a given date.
     * Prioritizes scheduled RosterEntry (if exists) before falling back to permanent ShiftAssignment.
     */
    public function getEffectiveShiftForEmployee(Employee $employee, CarbonInterface $date): ?Shift
    {
        return $this->resolveDailySchedule($employee, $date)['shift'];
    }

    /**
     * Get specific roster entry for an employee on a given date.
     */
    public function getRosterEntryForEmployee(Employee $employee, CarbonInterface $date): ?RosterEntry
    {
        return RosterEntry::where('employee_id', $employee->id)
            ->whereDate('roster_date', $date->toDateString())
            ->where(function ($query) {
                $query->whereIn('status', ['published', 'locked'])
                    ->orWhere('is_overridden', true)
                    ->orWhereHas('roster', function ($r) {
                        $r->where('status', '!=', 'archived');
                    })
                    ->orWhereNull('roster_id');
            })
            ->with('shift')
            ->first();
    }

    /**
     * List public holidays.
     *
     * @return Collection<int, PublicHoliday>
     */
    public function listHolidays(?int $year = null): Collection
    {
        $query = PublicHoliday::query()->orderBy('holiday_date');

        if ($year !== null) {
            $query->whereYear('holiday_date', $year);
        }

        return $query->get();
    }

    /**
     * Create public holiday.
     *
     * @param  array<string, mixed>  $data
     */
    public function createHoliday(array $data): PublicHoliday
    {
        return DB::transaction(static function () use ($data): PublicHoliday {
            return PublicHoliday::create([
                'name' => $data['name'],
                'holiday_date' => $data['holiday_date'],
                'type' => $data['type'] ?? 'statutory',
                'description' => $data['description'] ?? null,
            ]);
        });
    }

    /**
     * Update public holiday.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateHoliday(PublicHoliday $holiday, array $data): PublicHoliday
    {
        return DB::transaction(static function () use ($holiday, $data): PublicHoliday {
            $holiday->update([
                'name' => $data['name'],
                'holiday_date' => $data['holiday_date'],
                'type' => $data['type'] ?? $holiday->type,
                'description' => $data['description'] ?? $holiday->description,
            ]);

            return $holiday;
        });
    }

    /**
     * Delete public holiday.
     */
    public function deleteHoliday(PublicHoliday $holiday): bool
    {
        return (bool) $holiday->delete();
    }

    /**
     * Check if a date is a public holiday.
     */
    public function isHoliday(CarbonInterface $date): ?PublicHoliday
    {
        return PublicHoliday::whereDate('holiday_date', $date->toDateString())->first();
    }

    /**
     * Seed Sri Lankan statutory, mercantile and Poya holidays for a year.
     *
     * @return array<int, PublicHoliday>
     */
    public function seedSriLankanHolidays(int $year, ?string $tenantId = null): array
    {
        $goodFriday = $this->calculateGoodFridayDate($year);

        $lunarByYear = [
            2024 => [
                ['date' => '2024-01-15', 'name' => 'Tamil Thai Pongal Day', 'type' => 'statutory'],
                ['date' => '2024-01-25', 'name' => 'Duruthu Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2024-02-23', 'name' => 'Navam Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2024-03-08', 'name' => 'Mahasivarathri Day', 'type' => 'mercantile'],
                ['date' => '2024-03-24', 'name' => 'Medin Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2024-04-11', 'name' => 'Id Ul-Fitr (Ramazan Festival)', 'type' => 'mercantile'],
                ['date' => '2024-04-23', 'name' => 'Bak Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2024-05-23', 'name' => 'Vesak Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2024-05-24', 'name' => 'Day Following Vesak Full Moon Poya Day', 'type' => 'statutory'],
                ['date' => '2024-06-21', 'name' => 'Poson Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2024-07-20', 'name' => 'Esala Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2024-08-19', 'name' => 'Nikini Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2024-09-17', 'name' => 'Binara Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2024-10-17', 'name' => 'Vap Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2024-11-15', 'name' => 'Il Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2024-12-14', 'name' => 'Unduvap Full Moon Poya Day', 'type' => 'poya'],
            ],
            2025 => [
                ['date' => '2025-01-13', 'name' => 'Duruthu Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2025-01-14', 'name' => 'Tamil Thai Pongal Day', 'type' => 'statutory'],
                ['date' => '2025-02-12', 'name' => 'Navam Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2025-02-26', 'name' => 'Mahasivarathri Day', 'type' => 'mercantile'],
                ['date' => '2025-03-13', 'name' => 'Medin Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2025-03-31', 'name' => 'Id Ul-Fitr (Ramazan Festival)', 'type' => 'mercantile'],
                ['date' => '2025-04-12', 'name' => 'Bak Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2025-05-12', 'name' => 'Vesak Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2025-05-13', 'name' => 'Day Following Vesak Full Moon Poya Day', 'type' => 'statutory'],
                ['date' => '2025-06-10', 'name' => 'Poson Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2025-07-10', 'name' => 'Esala Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2025-08-08', 'name' => 'Nikini Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2025-09-07', 'name' => 'Binara Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2025-10-06', 'name' => 'Vap Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2025-10-20', 'name' => 'Deepavali Festival Day', 'type' => 'mercantile'],
                ['date' => '2025-11-05', 'name' => 'Il Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2025-12-04', 'name' => 'Unduvap Full Moon Poya Day', 'type' => 'poya'],
            ],
            2026 => [
                ['date' => '2026-01-03', 'name' => 'Duruthu Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-01-15', 'name' => 'Tamil Thai Pongal Day', 'type' => 'statutory'],
                ['date' => '2026-02-01', 'name' => 'Navam Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-02-15', 'name' => 'Mahasivarathri Day', 'type' => 'mercantile'],
                ['date' => '2026-03-02', 'name' => 'Medin Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-03-21', 'name' => 'Id Ul-Fitr (Ramazan Festival)', 'type' => 'mercantile'],
                ['date' => '2026-04-01', 'name' => 'Bak Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-05-01', 'name' => 'Vesak Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-05-02', 'name' => 'Day Following Vesak Full Moon Poya Day', 'type' => 'statutory'],
                ['date' => '2026-05-28', 'name' => 'Id Ul-Alha (Hadji Festival Day)', 'type' => 'mercantile'],
                ['date' => '2026-05-30', 'name' => 'Adhi Poson Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-06-29', 'name' => 'Poson Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-07-29', 'name' => 'Esala Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-08-26', 'name' => "Milad-Un-Nabi (Holy Prophet's Birthday)", 'type' => 'statutory'],
                ['date' => '2026-08-27', 'name' => 'Nikini Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-09-26', 'name' => 'Binara Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-10-25', 'name' => 'Vap Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-11-08', 'name' => 'Deepavali Festival Day', 'type' => 'mercantile'],
                ['date' => '2026-11-24', 'name' => 'Il Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2026-12-23', 'name' => 'Unduvap Full Moon Poya Day', 'type' => 'poya'],
            ],
            2027 => [
                ['date' => '2027-01-14', 'name' => 'Tamil Thai Pongal Day', 'type' => 'statutory'],
                ['date' => '2027-01-22', 'name' => 'Duruthu Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2027-02-20', 'name' => 'Navam Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2027-03-06', 'name' => 'Mahasivarathri Day', 'type' => 'mercantile'],
                ['date' => '2027-03-10', 'name' => 'Id Ul-Fitr (Ramazan Festival)', 'type' => 'mercantile'],
                ['date' => '2027-03-22', 'name' => 'Medin Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2027-04-20', 'name' => 'Bak Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2027-05-20', 'name' => 'Vesak Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2027-05-21', 'name' => 'Day Following Vesak Full Moon Poya Day', 'type' => 'statutory'],
                ['date' => '2027-06-18', 'name' => 'Poson Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2027-07-18', 'name' => 'Esala Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2027-08-17', 'name' => 'Nikini Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2027-09-15', 'name' => 'Binara Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2027-10-15', 'name' => 'Vap Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2027-10-29', 'name' => 'Deepavali Festival Day', 'type' => 'mercantile'],
                ['date' => '2027-11-13', 'name' => 'Il Full Moon Poya Day', 'type' => 'poya'],
                ['date' => '2027-12-13', 'name' => 'Unduvap Full Moon Poya Day', 'type' => 'poya'],
            ],
        ];

        $fixedHolidays = [
            ['date' => "{$year}-02-04", 'name' => 'National Independence Day', 'type' => 'statutory'],
            ['date' => $goodFriday, 'name' => 'Good Friday', 'type' => 'mercantile'],
            ['date' => "{$year}-04-13", 'name' => 'Day Prior to Sinhala & Tamil New Year', 'type' => 'statutory'],
            ['date' => "{$year}-04-14", 'name' => 'Sinhala & Tamil New Year Day', 'type' => 'statutory'],
            ['date' => "{$year}-05-01", 'name' => "May Day (International Workers' Day)", 'type' => 'statutory'],
            ['date' => "{$year}-12-25", 'name' => 'Christmas Day', 'type' => 'statutory'],
        ];

        $defaults = array_merge($fixedHolidays, $lunarByYear[$year] ?? [
            ['date' => "{$year}-01-14", 'name' => 'Tamil Thai Pongal Day', 'type' => 'statutory'],
        ]);

        // Avoid duplicate same-date collisions (e.g. 2026-05-01 May Day & Vesak) by merging display names cleanly
        $byDate = [];
        foreach ($defaults as $item) {
            $d = $item['date'];
            if (isset($byDate[$d])) {
                $byDate[$d]['name'] .= ' / '.$item['name'];
            } else {
                $byDate[$d] = $item;
            }
        }
        ksort($byDate);

        $tenantId = $tenantId
            ?? session('tenant_id')
            ?? (app()->has('current_tenant_id') ? app('current_tenant_id') : null)
            ?? auth()->user()?->tenant_id;

        return DB::transaction(static function () use ($byDate, $tenantId): array {
            $created = [];
            foreach ($byDate as $item) {
                $holiday = PublicHoliday::firstOrCreate(
                    array_filter([
                        'tenant_id' => $tenantId,
                        'holiday_date' => $item['date'],
                    ], static fn ($v) => $v !== null),
                    [
                        'name' => $item['name'],
                        'type' => $item['type'],
                        'description' => "Official Sri Lankan holiday ({$item['type']}).",
                    ]
                );
                $created[] = $holiday;
            }

            return $created;
        });
    }

    /**
     * Compute exact Good Friday date (YYYY-MM-DD) for any Gregorian year.
     */
    private function calculateGoodFridayDate(int $year): string
    {
        $a = $year % 19;
        $b = intdiv($year, 100);
        $c = $year % 100;
        $d = intdiv($b, 4);
        $e = $b % 4;
        $f = intdiv($b + 8, 25);
        $g = intdiv($b - $f + 1, 3);
        $h = (19 * $a + $b - $d - $g + 15) % 30;
        $i = intdiv($c, 4);
        $k = $c % 4;
        $l = (32 + 2 * $e + 2 * $i - $h - $k) % 7;
        $m = intdiv($a + 11 * $h + 22 * $l, 451);
        $month = intdiv($h + $l - 7 * $m + 114, 31);
        $day = (($h + $l - 7 * $m + 114) % 31) + 1;

        return Carbon::createFromDate($year, $month, $day)->subDays(2)->toDateString();
    }
}
